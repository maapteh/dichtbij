import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { simplifyMessageResilient, type AIProvider } from '../../ai/index.js';
import {
  getAvatarMimeType,
  isValidAvatarFilename,
  resolveAvatarDir,
  resolveAvatarForTelegramKey,
  resolvePersonByName,
} from '../../bot/avatars.js';
import type { AppConfig } from '../../config.js';
import type { MamaDatabase } from '../../db/database.js';
import { renderEinkPng } from '../../display/einkPng.js';
import { renderEinkSvg } from '../../display/einkSvg.js';
import {
  buildDashboardViewModel,
  DINNER_HIDE_AFTER_MINUTES,
  resolveActiveLanguage,
  resolveDisplayTheme,
  resolveNightHours,
  resolveRecipientName,
  resolveRefreshIntervalSec,
  resolveVideoCallSettings,
} from '../../display/viewModel.js';
import { addDaysToIsoDate, getZonedDateParts } from '../../i18n/index.js';
import { isDisplayRequestAuthorized, safeTokenEqual } from '../auth.js';
import type { AuthRateLimiter } from '../rateLimit.js';

const createMealSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  title: z.string().min(1).max(200),
  description: z.string().max(200).optional(),
  source: z.string().max(40).optional(),
});

const batchMealsSchema = z.object({
  meals: z.array(createMealSchema).min(1).max(60),
});

const createVisitSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  visitorName: z.string().min(1).max(100),
  relationship: z.string().max(80).optional(),
  note: z.string().max(200).optional(),
  createdBy: z.string().max(80).optional(),
});

const createActivitySchema = z
  .object({
    title: z.string().min(1).max(120),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable()
      .optional(),
    repeatDays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    endTime: z.string().regex(/^\d{2}:\d{2}$/),
    location: z.string().max(80).optional(),
    createdBy: z.string().max(80).optional(),
  })
  .refine((data) => Boolean(data.date) || (data.repeatDays && data.repeatDays.length > 0), {
    message: 'Provide either a date or at least one repeat day.',
  })
  .refine((data) => data.endTime > data.startTime, {
    message: 'endTime must be after startTime.',
  });

const simplifySchema = z.object({
  senderName: z.string().min(1).max(80),
  rawText: z.string().min(1).max(1000),
});

const createMessageSchema = z.object({
  senderName: z.string().min(1).max(80),
  rawText: z.string().min(1).max(1000),
  displayText: z.string().min(1).max(400).optional(),
  simplify: z.boolean().optional().default(true),
  pinned: z.boolean().optional().default(false),
});

const extractMenuSchema = z.object({
  imageBase64: z.string().min(10),
  mimeType: z.string().min(3).max(60).default('image/jpeg'),
  referenceDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  autoSave: z.boolean().optional().default(false),
});

const telegramAliasEntrySchema = z.object({
  telegramUser: z.string().trim().min(1).max(80),
  displayName: z.string().trim().min(1).max(80),
  synonyms: z.array(z.string().trim().min(1).max(80)).max(30).optional().default([]),
});

const settingsSchema = z.object({
  recipientName: z.string().min(1).max(60).optional(),
  language: z.enum(['nl', 'en']).optional(),
  adminSkin: z.enum(['default', 'warm', 'calm']).optional(),
  displayTheme: z.enum(['auto', 'day', 'night', 'eink', 'eink-dark']).optional(),
  refreshIntervalSec: z
    .number()
    .int()
    .refine((v) => v === 0 || (v >= 15 && v <= 3600), {
      message: 'Refresh interval must be 0 (live push) or between 15 and 3600 seconds.',
    })
    .optional(),
  nightStartHour: z.number().int().min(0).max(23).optional(),
  nightEndHour: z.number().int().min(0).max(23).optional(),
  videoCallEnabled: z.boolean().optional(),
  telegramAliases: z.array(telegramAliasEntrySchema).max(100).optional(),
  telegramUserAliases: z
    .record(z.string().trim().min(1).max(80), z.string().trim().min(1).max(80))
    .refine((obj) => Object.keys(obj).length <= 100, {
      message: 'At most 100 Telegram user aliases are allowed.',
    })
    .optional(),
});

function parseEinkTheme(raw: unknown): 'auto' | 'light' | 'dark' {
  const value = typeof raw === 'string' ? raw.toLowerCase() : 'auto';
  if (value === 'light' || value === 'day') return 'light';
  if (value === 'dark' || value === 'night' || value === 'inverted') return 'dark';
  return 'auto';
}

export function createApiRouter(deps: {
  db: MamaDatabase;
  config: AppConfig;
  ai: AIProvider;
  authRateLimiter: AuthRateLimiter;
}): Router {
  const { db, config, ai, authRateLimiter } = deps;
  const router = Router();
  const avatarDir = resolveAvatarDir(config.databasePath);
  const EINK_PNG_CACHE_MAX = 16;
  const einkPngCache = new Map<string, Buffer>();
  const MAX_SSE_CLIENTS = 12;
  let activeSseClients = 0;

  const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
    const forwardedProto = req.header('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
    if (forwardedProto === 'http') {
      res.status(403).json({ error: 'HTTPS required.' });
      return;
    }
    if (!config.adminToken) return next();
    const limit = authRateLimiter.check(req);
    if (limit.blocked) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({ error: 'Too many failed attempts. Please wait and try again.' });
      return;
    }
    const provided = req.header('x-admin-token') || String(req.query.token ?? '');
    if (!safeTokenEqual(provided, config.adminToken)) {
      authRateLimiter.recordFailure(req);
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }
    authRateLimiter.clear(req);
    next();
  };

  const requireDisplay = (req: Request, res: Response, next: NextFunction) => {
    if (!config.displayToken) return next();
    const forwardedProto = req.header('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
    if (forwardedProto === 'http') {
      res.status(403).json({ error: 'HTTPS required.' });
      return;
    }
    const limit = authRateLimiter.check(req);
    if (limit.blocked) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({ error: 'Too many failed attempts. Please wait and try again.' });
      return;
    }
    if (!isDisplayRequestAuthorized(req, config)) {
      authRateLimiter.recordFailure(req);
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }
    authRateLimiter.clear(req);
    next();
  };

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
    if (activeSseClients >= MAX_SSE_CLIENTS) {
      res.status(503).json({ error: 'Too many active live streams.' });
      return;
    }

    const langOverride = typeof req.query.lang === 'string' ? req.query.lang : undefined;
    activeSseClients += 1;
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

    let closed = false;
    const cleanup = () => {
      if (closed) return;
      closed = true;
      activeSseClients = Math.max(0, activeSseClients - 1);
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
    const cacheKey = `${db.getVersion()}|${zoned.isoDate}|${zoned.timeString}|${activeLang}|${theme}|${width ?? 800}x${height ?? 480}`;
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

  // Meals (defaults to upcoming / future meals only — excludes already-eaten meals)
  router.get('/meals', requireDisplay, (req, res) => {
    const zoned = getZonedDateParts(new Date(), config.timezone);
    const today = zoned.isoDate;
    const nowMinutes = zoned.hour * 60 + zoned.minute;
    const hasCustomRange = typeof req.query.from === 'string' || typeof req.query.to === 'string';
    const from = typeof req.query.from === 'string' ? req.query.from : today;
    const to = typeof req.query.to === 'string' ? req.query.to : addDaysToIsoDate(today, 14);
    let meals = db.listMealsRange(from, to);

    if (!hasCustomRange) {
      const lastTodayMeal = meals.findLast((m) => m.date === today);
      meals = meals.filter((m) => {
        if (m.date > today) return true;
        if (m.date < today) return false;
        if (lastTodayMeal && m.id === lastTodayMeal.id) return true;
        const [h, min] = m.time.split(':').map(Number);
        const mealMinutes = (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(min) ? min : 0);
        return nowMinutes < mealMinutes + DINNER_HIDE_AFTER_MINUTES;
      });
    }

    res.json({ meals });
  });

  router.post('/meals', requireAdmin, (req, res) => {
    const parsed = createMealSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const today = getZonedDateParts(new Date(), config.timezone).isoDate;
    db.pruneOldMeals(addDaysToIsoDate(today, -7));
    const meal = db.upsertMeal(parsed.data);
    res.status(201).json({ meal });
  });

  router.post('/meals/batch', requireAdmin, (req, res) => {
    const parsed = batchMealsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const today = getZonedDateParts(new Date(), config.timezone).isoDate;
    db.pruneOldMeals(addDaysToIsoDate(today, -7));
    const meals = db.saveMealsBatch(
      parsed.data.meals.map((m) => ({ ...m, source: m.source ?? 'menu_photo' })),
    );
    res.status(201).json({ meals });
  });

  router.post(
    '/meals/extract-menu',
    requireAdmin,
    express.json({ limit: '15mb' }),
    async (req, res) => {
      const parsed = extractMenuSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.flatten() });
        return;
      }

      try {
        const today = getZonedDateParts(new Date(), config.timezone).isoDate;
        const language = resolveActiveLanguage(db, config);
        const result = await ai.extractWeeklyMenu({
          imageBase64: parsed.data.imageBase64,
          mimeType: parsed.data.mimeType,
          language,
          referenceDate: parsed.data.referenceDate ?? today,
        });

        if (parsed.data.autoSave && result.meals.length > 0) {
          db.saveMealsBatch(result.meals.map((m) => ({ ...m, source: 'menu_photo' })));
        }

        res.json(result);
      } catch (err) {
        res
          .status(500)
          .json({ error: err instanceof Error ? err.message : 'Menu extraction failed.' });
      }
    },
  );

  router.delete('/meals/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid meal id' });
      return;
    }
    res.json({ deleted: db.deleteMeal(id) });
  });

  // Visits
  router.get('/visits', requireDisplay, (req, res) => {
    const today = getZonedDateParts(new Date(), config.timezone).isoDate;
    const from = typeof req.query.from === 'string' ? req.query.from : today;
    const to = typeof req.query.to === 'string' ? req.query.to : addDaysToIsoDate(today, 14);
    res.json({ visits: db.listUpcomingVisits(from, to) });
  });

  router.post('/visits', requireAdmin, (req, res) => {
    const parsed = createVisitSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const resolved = resolvePersonByName(
      { name: parsed.data.visitorName, relationship: parsed.data.relationship },
      db.getTelegramAliases(),
      db.listTelegramUsers(),
      avatarDir,
    );
    const hasExplicitRel = Boolean(parsed.data.relationship?.trim());
    const visitorName =
      !hasExplicitRel && resolved.matchedAlias ? resolved.displayName : parsed.data.visitorName;
    const visit = db.addVisit({
      ...parsed.data,
      visitorName,
      visitorAvatar: resolved.avatarUrl,
    });
    res.status(201).json({ visit });
  });

  router.delete('/visits/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid visit id' });
      return;
    }
    res.json({ deleted: db.deleteVisit(id) });
  });

  // Activities (one-off or repeating)
  router.get('/activities', requireDisplay, (_req, res) => {
    res.json({ activities: db.listActivities() });
  });

  router.post('/activities', requireAdmin, (req, res) => {
    const parsed = createActivitySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const activity = db.addActivity(parsed.data);
    res.status(201).json({ activity });
  });

  router.put('/activities/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid activity id' });
      return;
    }
    const parsed = createActivitySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const activity = db.updateActivity(id, parsed.data);
    if (!activity) {
      res.status(404).json({ error: 'Activity not found' });
      return;
    }
    res.json({ activity });
  });

  router.delete('/activities/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid activity id' });
      return;
    }
    res.json({ deleted: db.deleteActivity(id) });
  });

  // Messages + AI Simplification
  router.post('/messages/simplify', requireAdmin, async (req, res) => {
    const parsed = simplifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }

    try {
      const today = getZonedDateParts(new Date(), config.timezone).isoDate;
      const resolvedSender = resolvePersonByName(
        { name: parsed.data.senderName },
        db.getTelegramAliases(),
        db.listTelegramUsers(),
        avatarDir,
      );
      const result = await simplifyMessageResilient(ai, {
        rawText: parsed.data.rawText,
        senderName: resolvedSender.displayName,
        recipientName: resolveRecipientName(db, config),
        language: resolveActiveLanguage(db, config),
        todayIsoDate: today,
      });
      res.json(result);
    } catch (err) {
      res
        .status(500)
        .json({ error: err instanceof Error ? err.message : 'Simplification failed.' });
    }
  });

  router.post('/messages', requireAdmin, async (req, res) => {
    const parsed = createMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }

    try {
      const resolvedSender = resolvePersonByName(
        { name: parsed.data.senderName },
        db.getTelegramAliases(),
        db.listTelegramUsers(),
        avatarDir,
      );
      let displayText = parsed.data.displayText ?? parsed.data.rawText;
      let aiFallback = false;
      if (!parsed.data.displayText && parsed.data.simplify) {
        const today = getZonedDateParts(new Date(), config.timezone).isoDate;
        const simplified = await simplifyMessageResilient(ai, {
          rawText: parsed.data.rawText,
          senderName: resolvedSender.displayName,
          recipientName: resolveRecipientName(db, config),
          language: resolveActiveLanguage(db, config),
          todayIsoDate: today,
        });
        displayText = simplified.simplifiedText;
        aiFallback = Boolean(simplified.fallback);
      }

      const message = db.addMessage({
        senderName: resolvedSender.displayName,
        senderAvatar: resolvedSender.avatarUrl,
        rawText: parsed.data.rawText,
        displayText,
        pinned: parsed.data.pinned,
      });
      res.status(201).json({ message, ...(aiFallback ? { aiFallback: true } : {}) });
    } catch (err) {
      res
        .status(500)
        .json({ error: err instanceof Error ? err.message : 'Failed to save message.' });
    }
  });

  router.delete('/messages/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid message id' });
      return;
    }
    res.json({ deleted: db.deactivateMessage(id) });
  });

  // Opt-in video calls (off by default — must be enabled in Settings)
  // Built-in private 1-to-1 WebRTC (/call/:id).
  const startCallSchema = z.object({
    callerName: z.string().trim().min(1).max(80).optional(),
  });

  const callSignalSchema = z.object({
    from: z.enum(['caller', 'callee']),
    type: z.enum(['offer', 'answer', 'ice', 'ready', 'bye']),
    payload: z.unknown().optional(),
  });

  router.post('/call/start', requireAdmin, (req, res) => {
    const videoCall = resolveVideoCallSettings(db);
    if (!videoCall.enabled) {
      res.status(403).json({ error: 'Video calling is disabled in Settings.' });
      return;
    }
    const parsed = startCallSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const rawCaller = parsed.data.callerName || 'Familie';
    const resolved = resolvePersonByName(
      { name: rawCaller },
      db.getTelegramAliases(),
      db.listTelegramUsers(),
      avatarDir,
    );
    const host = req.header('host');
    const proto = req.header('x-forwarded-proto')?.split(',')[0]?.trim() || req.protocol || 'https';
    const inferredBase = host ? `${proto}://${host}` : '';
    const call = db.startActiveCall({
      publicBaseUrl: config.publicUrl || inferredBase,
      callerName: resolved.displayName,
      callerAvatar: resolved.avatarUrl,
    });
    res.status(201).json({ call });
  });

  router.post('/call/end', requireAdmin, (_req, res) => {
    res.json({ ended: db.endActiveCall() });
  });

  // Allows the tablet display itself to hang up / dismiss the active call
  router.post('/call/dismiss', requireDisplay, (_req, res) => {
    res.json({ ended: db.endActiveCall() });
  });

  // WebRTC signaling relay (gated by the active 128-bit call ID + rate limiter)
  router.post('/call/:id/signal', (req, res) => {
    const limit = authRateLimiter.check(req);
    if (limit.blocked) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({ error: 'Too many failed attempts. Please wait and try again.' });
      return;
    }
    const callId = String(req.params.id ?? '');
    const active = db.getActiveCall();
    if (!active || !safeTokenEqual(callId, active.id)) {
      authRateLimiter.recordFailure(req);
      res.status(404).json({ error: 'Call not found.' });
      return;
    }
    authRateLimiter.clear(req);
    const parsed = callSignalSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    db.pushCallSignal(active.id, parsed.data);
    if (parsed.data.type === 'bye') {
      db.endActiveCall();
    }
    res.json({ ok: true });
  });

  router.get('/call/:id/stream', (req, res) => {
    const limit = authRateLimiter.check(req);
    if (limit.blocked) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({ error: 'Too many failed attempts. Please wait and try again.' });
      return;
    }
    const callId = String(req.params.id ?? '');
    const role = req.query.role === 'callee' ? 'callee' : 'caller';
    const active = db.getActiveCall();
    if (!active || !safeTokenEqual(callId, active.id)) {
      authRateLimiter.recordFailure(req);
      res.status(404).json({ error: 'Call not found.' });
      return;
    }
    authRateLimiter.clear(req);
    if (activeSseClients >= MAX_SSE_CLIENTS) {
      res.status(503).json({ error: 'Too many active live streams.' });
      return;
    }

    activeSseClients += 1;
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    res.write(`event: ready\ndata: ${JSON.stringify({ id: active.id })}\n\n`);

    // Replay buffered signals from the other peer so late joiners connect immediately
    for (const msg of db.getCallSignalBuffer(active.id)) {
      if (msg.from !== role) {
        res.write(`event: signal\ndata: ${JSON.stringify(msg)}\n\n`);
      }
    }

    const unsubscribe = db.onCallSignal((msg) => {
      if (msg.from !== role) {
        res.write(`event: signal\ndata: ${JSON.stringify(msg)}\n\n`);
      }
    });
    const heartbeat = setInterval(() => {
      res.write(': ping\n\n');
    }, 20_000);
    heartbeat.unref();

    let closed = false;
    const cleanup = () => {
      if (closed) return;
      closed = true;
      activeSseClients = Math.max(0, activeSseClients - 1);
      clearInterval(heartbeat);
      unsubscribe();
    };
    req.on('close', cleanup);
    res.on('close', cleanup);
  });

  // Settings
  const buildSettingsPayload = () => {
    const telegramAliases = db.getTelegramAliases();
    const telegramUserAliases = db.getTelegramUserAliases();
    const telegramUsers = db.listTelegramUsers();
    const aliasAvatars: Record<string, string> = {};
    for (const entry of telegramAliases) {
      const avatar = resolveAvatarForTelegramKey(entry.telegramUser, telegramUsers, avatarDir);
      if (avatar) {
        aliasAvatars[entry.telegramUser] = avatar;
      }
    }
    const { nightStartHour, nightEndHour } = resolveNightHours(db, config);
    const videoCall = resolveVideoCallSettings(db);
    return {
      recipientName: resolveRecipientName(db, config),
      language: resolveActiveLanguage(db, config),
      adminSkin: (() => {
        const s = db.getSetting('adminSkin');
        return s === 'warm' || s === 'calm' ? s : 'default';
      })(),
      displayTheme: resolveDisplayTheme(db),
      refreshIntervalSec: resolveRefreshIntervalSec(db),
      nightStartHour,
      nightEndHour,
      videoCallEnabled: videoCall.enabled,
      telegramAliases,
      telegramUserAliases,
      aliasAvatars,
      telegramUsers,
    };
  };

  router.get('/settings', requireAdmin, (_req, res) => {
    res.json(buildSettingsPayload());
  });

  router.put('/settings', requireAdmin, (req, res) => {
    const parsed = settingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    if (parsed.data.recipientName) {
      db.setSetting('recipientName', parsed.data.recipientName);
    }
    if (parsed.data.language) {
      db.setSetting('language', parsed.data.language);
    }
    if (parsed.data.adminSkin) {
      db.setSetting('adminSkin', parsed.data.adminSkin);
    }
    if (parsed.data.displayTheme) {
      db.setSetting('displayTheme', parsed.data.displayTheme);
    }
    if (parsed.data.refreshIntervalSec !== undefined) {
      db.setSetting('refreshIntervalSec', String(parsed.data.refreshIntervalSec));
    }
    if (parsed.data.nightStartHour !== undefined) {
      db.setSetting('nightStartHour', String(parsed.data.nightStartHour));
    }
    if (parsed.data.nightEndHour !== undefined) {
      db.setSetting('nightEndHour', String(parsed.data.nightEndHour));
    }
    if (parsed.data.videoCallEnabled !== undefined) {
      db.setSetting('videoCallEnabled', parsed.data.videoCallEnabled ? 'true' : 'false');
      if (!parsed.data.videoCallEnabled) {
        db.endActiveCall();
      }
    }
    if (parsed.data.telegramAliases !== undefined) {
      db.setTelegramAliases(parsed.data.telegramAliases);
    } else if (parsed.data.telegramUserAliases !== undefined) {
      db.setTelegramUserAliases(parsed.data.telegramUserAliases);
    }
    res.json(buildSettingsPayload());
  });

  return router;
}
