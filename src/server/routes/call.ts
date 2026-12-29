import { Router } from 'express';
import { z } from 'zod';
import { resolvePersonByName } from '../../bot/avatars.js';
import type { ActiveCallRecord } from '../../db/database.js';
import { resolveVideoCallSettings } from '../../display/viewModel.js';
import { inferPublicBaseUrl, type ApiRouteContext } from './context.js';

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

  return router;
}
