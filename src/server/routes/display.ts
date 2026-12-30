import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { renderSVG } from 'uqr';
import { getAvatarMimeType, isValidAvatarFilename } from '../../bot/avatars.js';
import { renderEinkPng } from '../../display/einkPng.js';
import { renderEinkSvg } from '../../display/einkSvg.js';
import {
  buildDashboardViewModel,
  resolveActiveLanguage,
  resolveDisplayTextSize,
} from '../../display/viewModel.js';
import { getZonedDateParts } from '../../i18n/index.js';
import { inferPublicBaseUrl, type ApiRouteContext } from './context.js';

function parseEinkTheme(raw: unknown): 'auto' | 'light' | 'dark' {
  const value = typeof raw === 'string' ? raw.toLowerCase() : 'auto';
  if (value === 'light' || value === 'day') return 'light';
  if (value === 'dark' || value === 'night' || value === 'inverted') return 'dark';
  return 'auto';
}

export function createDisplayRouter(ctx: ApiRouteContext): Router {
  const { db, config, avatarDir, ssePool, requireAdmin, requireDisplay } = ctx;
  const router = Router();
  const EINK_PNG_CACHE_MAX = 16;
  const einkPngCache = new Map<string, Buffer>();

  router.get('/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true });
  });

  // Live dashboard JSON (consumed by kiosk web page or custom clients)
  // Uses a content ETag excluding generatedAt/timeString so prepaid SIM tablets get 0-byte 304s
  // whenever schedule & state are unchanged (clock ticks locally in the browser).
  router.get('/dashboard', requireDisplay, (req, res) => {
    const langOverride = typeof req.query.lang === 'string' ? req.query.lang : undefined;
    const vm = buildDashboardViewModel(db, config, { languageOverride: langOverride });
    const contentHash = crypto
      .createHash('sha1')
      .update(JSON.stringify({ ...vm, generatedAt: '', timeString: '' }))
      .digest('base64url');
    const etag = `W/"${contentHash}"`;
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'private, no-cache');
    if (req.header('if-none-match') === etag) {
      res.status(304).end();
      return;
    }
    res.json(vm);
  });

  // Optional Server-Sent Events (SSE) live push stream for instant updates to 1–4 displays
  router.get('/dashboard/stream', requireDisplay, (req, res) => {
    const release = ssePool.acquire();
    if (!release) {
      res.status(503).json({ error: 'Too many active live streams.' });
      return;
    }

    const langOverride = typeof req.query.lang === 'string' ? req.query.lang : undefined;
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    const pushUpdate = () => {
      const vm = buildDashboardViewModel(db, config, { languageOverride: langOverride });
      res.write(`event: update\ndata: ${JSON.stringify(vm)}\n\n`);
    };

    res.write(`event: ready\ndata: ${JSON.stringify({ version: db.getVersion() })}\n\n`);

    const unsubscribe = db.onChange(pushUpdate);
    const heartbeat = setInterval(() => {
      res.write(': ping\n\n');
    }, 25_000);
    heartbeat.unref();

    const cleanup = () => {
      release();
      clearInterval(heartbeat);
      unsubscribe();
    };

    req.on('close', cleanup);
    res.on('close', cleanup);
  });

  // Cached Telegram user avatars (served locally without exposing the bot token)
  router.get('/avatars/:filename', requireDisplay, (req, res) => {
    const filename = String(req.params.filename ?? '');
    if (!isValidAvatarFilename(filename)) {
      res.status(400).json({ error: 'Invalid avatar filename.' });
      return;
    }
    const fullPath = path.join(avatarDir, filename);
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'Avatar not found.' });
      return;
    }
    res.setHeader('Content-Type', getAvatarMimeType(filename));
    res.setHeader('Cache-Control', 'private, max-age=604800, stale-while-revalidate=2592000');
    res.sendFile(fullPath, { cacheControl: false, etag: true, lastModified: true });
  });

  // E-ink SVG & PNG endpoints (supports ?theme=auto|light|dark)
  router.get('/display/eink.svg', requireDisplay, (req, res) => {
    const langOverride = typeof req.query.lang === 'string' ? req.query.lang : undefined;
    const width = req.query.width ? Number(req.query.width) : undefined;
    const height = req.query.height ? Number(req.query.height) : undefined;
    const theme = parseEinkTheme(req.query.theme);
    const vm = buildDashboardViewModel(db, config, { languageOverride: langOverride });
    const svg = renderEinkSvg(vm, { width, height, avatarDir, theme });
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(svg);
  });

  router.get('/display/eink.png', requireDisplay, (req, res) => {
    const langOverride = typeof req.query.lang === 'string' ? req.query.lang : undefined;
    const width = req.query.width ? Number(req.query.width) : undefined;
    const height = req.query.height ? Number(req.query.height) : undefined;
    const theme = parseEinkTheme(req.query.theme);
    const now = new Date();
    const zoned = getZonedDateParts(now, config.timezone);
    const activeLang = resolveActiveLanguage(db, config, langOverride);
    const textSize = resolveDisplayTextSize(db);
    const cacheKey = `${db.getVersion()}|${zoned.isoDate}|${zoned.timeString}|${activeLang}|${theme}|${textSize}|${width ?? 800}x${height ?? 480}`;
    const etag = `W/"${crypto.createHash('sha1').update(cacheKey).digest('base64url')}"`;
    res.setHeader('ETag', etag);
    if (req.header('if-none-match') === etag) {
      res.status(304).end();
      return;
    }

    let png = einkPngCache.get(cacheKey);
    if (!png) {
      const vm = buildDashboardViewModel(db, config, { now, languageOverride: langOverride });
      png = renderEinkPng(vm, { width, height, avatarDir, theme });
      if (einkPngCache.size >= EINK_PNG_CACHE_MAX) {
        const oldestKey = einkPngCache.keys().next().value;
        if (oldestKey) einkPngCache.delete(oldestKey);
      }
      einkPngCache.set(cacheKey, png);
    }

    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'no-store');
    res.send(png);
  });

  // Locally generated SVG QR code for pairing a tablet with the tokenized display URL
  router.get('/display/qr.svg', requireAdmin, (req, res) => {
    const baseUrl = inferPublicBaseUrl(req, config);
    const pathPart = config.displayToken ? `/?k=${encodeURIComponent(config.displayToken)}` : '/';
    const svg = renderSVG(`${baseUrl}${pathPart}`, {
      ecc: 'M',
      border: 2,
      blackColor: '#000000',
      whiteColor: '#FFFFFF',
    });
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.send(svg);
  });

  return router;
}
