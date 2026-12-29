import crypto from 'node:crypto';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { AppConfig } from '../config.js';
import type { ActiveCallRecord, DichtbijDatabase } from '../db/database.js';
import type { AuthRateLimiter } from './rateLimit.js';

export function safeTokenEqual(provided: string, expected: string): boolean {
  if (!expected || !provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isDisplayRequestAuthorized(req: Request, config: AppConfig): boolean {
  if (!config.displayToken) return true;
  const displayProvided =
    req.header('x-display-token') || String(req.query.k ?? req.query.key ?? '');
  if (safeTokenEqual(displayProvided, config.displayToken)) return true;

  if (config.adminToken) {
    const adminProvided = req.header('x-admin-token') || String(req.query.token ?? '');
    if (safeTokenEqual(adminProvided, config.adminToken)) return true;
  }
  return false;
}

export function redirectHttpToHttps(req: Request, res: Response): boolean {
  const forwardedProto = req.header('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  if (forwardedProto !== 'http') return false;
  const host = req.header('host')?.trim() ?? '';
  if (!/^[a-z0-9.-]+(?::\d{1,5})?$/i.test(host)) {
    res.status(400).send('Bad Request.');
    return true;
  }
  const rawPath = req.originalUrl || '/';
  const safePath = rawPath.startsWith('/') && !rawPath.startsWith('//') ? rawPath : '/';
  res.redirect(301, `https://${host}${safePath}`);
  return true;
}

function sendAuthError(res: Response, status: number, message: string, json: boolean): void {
  if (json) {
    res.status(status).json({ error: message });
  } else {
    res.status(status).send(message);
  }
}

export function createRequireAdmin(opts: {
  config: AppConfig;
  authRateLimiter: AuthRateLimiter;
  json: boolean;
}): RequestHandler {
  const { config, authRateLimiter, json } = opts;
  return (req: Request, res: Response, next: NextFunction) => {
    const forwardedProto = req.header('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
    if (forwardedProto === 'http') {
      if (json) {
        res.status(403).json({ error: 'HTTPS required.' });
        return;
      }
      if (redirectHttpToHttps(req, res)) return;
    }
    if (!config.adminToken) {
      next();
      return;
    }
    const limit = authRateLimiter.check(req);
    if (limit.blocked) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      sendAuthError(res, 429, 'Too many failed attempts. Please wait and try again.', json);
      return;
    }
    const provided = req.header('x-admin-token') || String(req.query.token ?? '');
    if (!safeTokenEqual(provided, config.adminToken)) {
      authRateLimiter.recordFailure(req);
      sendAuthError(res, 401, 'Unauthorized.', json);
      return;
    }
    authRateLimiter.clear(req);
    next();
  };
}

export function createRequireDisplay(opts: {
  config: AppConfig;
  authRateLimiter: AuthRateLimiter;
  json: boolean;
}): RequestHandler {
  const { config, authRateLimiter, json } = opts;
  return (req: Request, res: Response, next: NextFunction) => {
    if (!json && redirectHttpToHttps(req, res)) return;
    if (!config.displayToken) {
      next();
      return;
    }
    if (json) {
      const forwardedProto = req.header('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
      if (forwardedProto === 'http') {
        res.status(403).json({ error: 'HTTPS required.' });
        return;
      }
    }
    const limit = authRateLimiter.check(req);
    if (limit.blocked) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      sendAuthError(res, 429, 'Too many failed attempts. Please wait and try again.', json);
      return;
    }
    if (!isDisplayRequestAuthorized(req, config)) {
      authRateLimiter.recordFailure(req);
      sendAuthError(res, 401, 'Unauthorized.', json);
      return;
    }
    authRateLimiter.clear(req);
    next();
  };
}

export function createRequireActiveCall(opts: {
  db: DichtbijDatabase;
  authRateLimiter: AuthRateLimiter;
  json: boolean;
}): RequestHandler {
  const { db, authRateLimiter, json } = opts;
  return (req: Request, res: Response, next: NextFunction) => {
    if (!json && redirectHttpToHttps(req, res)) return;
    const limit = authRateLimiter.check(req);
    if (limit.blocked) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      sendAuthError(res, 429, 'Too many failed attempts. Please wait and try again.', json);
      return;
    }
    const callId = String(req.params.id ?? '');
    const active: ActiveCallRecord | null = db.getActiveCall();
    if (!active || !safeTokenEqual(callId, active.id)) {
      authRateLimiter.recordFailure(req);
      sendAuthError(res, 404, json ? 'Call not found.' : 'Call has ended or does not exist.', json);
      return;
    }
    authRateLimiter.clear(req);
    res.locals.activeCall = active;
    next();
  };
}
