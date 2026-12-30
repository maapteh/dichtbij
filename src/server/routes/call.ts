import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Router } from 'express';
import { z } from 'zod';
import { resolvePersonByName } from '../../bot/avatars.js';
import type { ActiveCallRecord } from '../../db/database.js';
import {
  isWithinNightHours,
  resolveActiveLanguage,
  resolveRecipientName,
  resolveVideoCallSettings,
} from '../../display/viewModel.js';
import { getAdminTranslations } from '../../i18n/index.js';
import { inferPublicBaseUrl, type ApiRouteContext } from './context.js';

export interface AsrAssetSpec {
  url: string;
  contentType: string;
  size: number;
  sha256: string;
}

export const TINYASR_COMMIT = 'c2e03f26442ab2e4b9e14c3919a85eede2f86d84';
export const TINYASR_VERSION = TINYASR_COMMIT.slice(0, 12);
const TINYASR_BASE_URL = `https://raw.githubusercontent.com/dkaraush/tinyasr/${TINYASR_COMMIT}`;

/**
 * Strict allowlist of on-device TinyASR WebAssembly & model files (Apache-2.0, dkaraush/tinyasr).
 * Every file is pinned to a single commit on raw.githubusercontent.com with exact byte size and
 * SHA-256 verification before caching.
 */
export const ASR_ASSETS: Record<string, AsrAssetSpec> = {
  'tinyasr.wasm': {
    url: `${TINYASR_BASE_URL}/web/tinyasr.wasm`,
    contentType: 'application/wasm',
    size: 885_977,
    sha256: 'feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7',
  },
  'tinyasr-relaxed.wasm': {
    url: `${TINYASR_BASE_URL}/web/tinyasr-relaxed.wasm`,
    contentType: 'application/wasm',
    size: 881_201,
    sha256: '02f5b68c069a71596817992adfdfeb1657e979b39fdb9463c48ecbef7acf1e1d',
  },
  'tinyasr-mt.wasm': {
    url: `${TINYASR_BASE_URL}/web/tinyasr-mt.wasm`,
    contentType: 'application/wasm',
    size: 940_066,
    sha256: '80207fee72bef4b7302531f47707c33529e33c2d49f2e6cb9b9f227e8c91676e',
  },
  'tinyasr-mt-relaxed.wasm': {
    url: `${TINYASR_BASE_URL}/web/tinyasr-mt-relaxed.wasm`,
    contentType: 'application/wasm',
    size: 935_138,
    sha256: 'a129bb4e1eb5beabd3bdf544fc0491c7d3231d2f01aad5d1273eeb960dc4923f',
  },
  'silero_vad.onnx.gz': {
    url: `${TINYASR_BASE_URL}/models/silero_vad.onnx.gz`,
    contentType: 'application/gzip',
    size: 1_936_861,
    sha256: '4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13',
  },
  'nl-sv-no-da-is-af.tzf.gz': {
    url: `${TINYASR_BASE_URL}/models/nl-sv-no-da-is-af.tzf.gz`,
    contentType: 'application/gzip',
    size: 38_278_216,
    sha256: 'f3953e13b986071c11fc333ae6d9ca973fc0a67e9364fb5203e4ac7082e8d234',
  },
  'en-ru-uk.tzf.gz': {
    url: `${TINYASR_BASE_URL}/models/en-ru-uk.tzf.gz`,
    contentType: 'application/gzip',
    size: 33_400_935,
    sha256: '5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53',
  },
};

const ASR_MODEL_BY_LANG: Record<'nl' | 'en', string> = {
  nl: 'nl-sv-no-da-is-af.tzf.gz',
  en: 'en-ru-uk.tzf.gz',
};

const ASR_SHARED_FILES = new Set([
  'tinyasr.wasm',
  'tinyasr-relaxed.wasm',
  'tinyasr-mt.wasm',
  'tinyasr-mt-relaxed.wasm',
  'silero_vad.onnx.gz',
]);

const inFlightAsrDownloads = new Map<string, Promise<void>>();

export async function ensureAsrAssetCached(
  asrDir: string,
  file: string,
  spec: AsrAssetSpec,
): Promise<string> {
  const destPath = path.join(asrDir, file);
  const shaPath = `${destPath}.sha256`;
  try {
    const [st, savedSha] = await Promise.all([
      fs.promises.stat(destPath),
      fs.promises.readFile(shaPath, 'utf8'),
    ]);
    if (st.isFile() && st.size === spec.size && savedSha.trim() === spec.sha256) {
      return destPath;
    }
  } catch {
    // Not cached yet or missing sidecar — download below
  }

  let pending = inFlightAsrDownloads.get(destPath);
  if (!pending) {
    pending = (async () => {
      await fs.promises.mkdir(asrDir, { recursive: true });
      const tmpPath = `${destPath}.${process.pid}.${Date.now()}.tmp`;
      const tmpShaPath = `${shaPath}.${process.pid}.${Date.now()}.tmp`;
      try {
        const upstream = await fetch(spec.url, {
          signal: AbortSignal.timeout(120_000),
          headers: { 'User-Agent': 'Dichtbij-TinyASR-Cache/1.0' },
        });
        if (!upstream.ok || !upstream.body) {
          throw new Error(`Upstream ASR fetch failed (${upstream.status})`);
        }
        const declaredLen = Number(upstream.headers.get('content-length') || 0);
        if (declaredLen > 0 && declaredLen !== spec.size) {
          throw new Error(`Unexpected ASR asset size (${declaredLen} !== ${spec.size})`);
        }

        const hash = crypto.createHash('sha256');
        let received = 0;
        const verifier = new Transform({
          transform(chunk: Buffer, _encoding, callback) {
            received += chunk.length;
            if (received > spec.size) {
              callback(new Error(`ASR asset exceeded expected size (${spec.size} bytes)`));
              return;
            }
            hash.update(chunk);
            callback(null, chunk);
          },
        });

        const nodeStream = Readable.fromWeb(
          upstream.body as Parameters<typeof Readable.fromWeb>[0],
        );
        await pipeline(nodeStream, verifier, fs.createWriteStream(tmpPath));

        if (received !== spec.size) {
          throw new Error(`Incomplete ASR asset (${received} !== ${spec.size})`);
        }
        const actualSha = hash.digest('hex');
        if (actualSha !== spec.sha256) {
          throw new Error(`ASR asset SHA-256 mismatch for ${file}`);
        }

        await fs.promises.writeFile(tmpShaPath, `${actualSha}\n`, 'utf8');
        await fs.promises.rename(tmpPath, destPath);
        await fs.promises.rename(tmpShaPath, shaPath);
      } catch (err) {
        await fs.promises.rm(tmpPath, { force: true }).catch(() => {});
        await fs.promises.rm(tmpShaPath, { force: true }).catch(() => {});
        throw err;
      } finally {
        inFlightAsrDownloads.delete(destPath);
      }
    })();
    inFlightAsrDownloads.set(destPath, pending);
  }

  await pending;
  return destPath;
}

const startCallSchema = z.object({
  callerName: z.string().trim().min(1).max(80).optional(),
});

const callSignalSchema = z.object({
  from: z.enum(['caller', 'callee']),
  type: z.enum(['offer', 'answer', 'ice', 'ready', 'bye']),
  payload: z.unknown().optional(),
});

/**
 * Opt-in private 1-to-1 WebRTC video call routes (off by default — must be enabled in Settings).
 */
export function createCallRouter(ctx: ApiRouteContext): Router {
  const { db, config, avatarDir, ssePool, requireAdmin, requireDisplay, requireActiveCall } = ctx;
  const router = Router();

  router.post('/call/start', requireAdmin, (req, res) => {
    const videoCall = resolveVideoCallSettings(db);
    if (!videoCall.enabled) {
      res.status(403).json({ error: 'Video calling is disabled in Settings.' });
      return;
    }
    const { isNight, nightRange } = isWithinNightHours(db, config);
    if (isNight) {
      const ui = getAdminTranslations(
        resolveActiveLanguage(db, config),
        resolveRecipientName(db, config),
      );
      res.status(409).json({
        error: `${ui.settings.videoCallNightBlocked} (${nightRange})`,
      });
      return;
    }
    const parsed = startCallSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: z.flattenError(parsed.error) });
      return;
    }
    const rawCaller = parsed.data.callerName || 'Familie';
    const resolved = resolvePersonByName(
      { name: rawCaller },
      db.getTelegramAliases(),
      db.listTelegramUsers(),
      avatarDir,
    );
    const call = db.startActiveCall({
      publicBaseUrl: inferPublicBaseUrl(req, config),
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
  router.post('/call/:id/signal', requireActiveCall, (req, res) => {
    const active = res.locals.activeCall as ActiveCallRecord;
    const parsed = callSignalSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: z.flattenError(parsed.error) });
      return;
    }
    db.pushCallSignal(active.id, parsed.data);
    if (parsed.data.type === 'bye') {
      db.endActiveCall();
    }
    res.json({ ok: true });
  });

  router.get('/call/:id/stream', requireActiveCall, (req, res) => {
    const active = res.locals.activeCall as ActiveCallRecord;
    const role = req.query.role === 'callee' ? 'callee' : 'caller';

    const release = ssePool.acquire();
    if (!release) {
      res.status(503).json({ error: 'Too many active live streams.' });
      return;
    }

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

    const cleanup = () => {
      release();
      clearInterval(heartbeat);
      unsubscribe();
    };

    req.on('close', cleanup);
    res.on('close', cleanup);
  });

  // Self-hosted lazy-cached TinyASR WebAssembly & model files for 100% on-device captions.
  // Disabled when callCaptionLanguage === 'off', and restricted strictly to the single configured language.
  const asrDir = path.join(path.dirname(avatarDir), 'asr');
  router.get('/call/:id/asr/:file', requireActiveCall, async (req, res) => {
    const { captionLanguage } = resolveVideoCallSettings(db);
    if (captionLanguage === 'off') {
      res.status(404).json({ error: 'Live captions are disabled.' });
      return;
    }
    const file = typeof req.params.file === 'string' ? req.params.file : '';
    const isAllowedForLang =
      ASR_SHARED_FILES.has(file) || file === ASR_MODEL_BY_LANG[captionLanguage];
    const spec = isAllowedForLang && Object.hasOwn(ASR_ASSETS, file) ? ASR_ASSETS[file] : undefined;
    if (!spec) {
      res.status(404).json({ error: 'Unknown ASR asset.' });
      return;
    }

    try {
      const cachedPath = await ensureAsrAssetCached(asrDir, file, spec);
      const stat = await fs.promises.stat(cachedPath);
      res.setHeader('Content-Type', spec.contentType);
      res.setHeader('Content-Length', String(stat.size));
      res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      const stream = fs.createReadStream(cachedPath);
      stream.on('error', () => {
        if (!res.headersSent) {
          res.status(502).json({ error: 'Failed to read cached ASR asset.' });
        } else {
          res.end();
        }
      });
      stream.pipe(res);
    } catch {
      if (!res.headersSent) {
        res.status(502).json({ error: 'Failed to download ASR asset.' });
      }
    }
  });

  return router;
}
