import crypto from 'node:crypto';
import type { Request } from 'express';
import type { AppConfig } from '../config.js';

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
