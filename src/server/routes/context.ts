import type { Request, RequestHandler } from 'express';
import type { AIProvider } from '../../ai/index.js';
import type { AppConfig } from '../../config.js';
import type { DichtbijDatabase } from '../../db/database.js';
import { getForwardedProto } from '../rateLimit.js';

export interface SsePool {
  acquire(): (() => void) | null;
}

export function createSsePool(maxClients = 12): SsePool {
  let active = 0;
  return {
    acquire() {
      if (active >= maxClients) return null;
      active += 1;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        active = Math.max(0, active - 1);
      };
    },
  };
}

export function inferPublicBaseUrl(req: Request, config: AppConfig): string {
  if (config.publicUrl) return config.publicUrl;
  const rawHost = req.header('host')?.trim() ?? '';
  const safeHost = /^[a-z0-9.-]+(?::\d{1,5})?$/i.test(rawHost) ? rawHost : '';
  if (!safeHost) return '';
  const forwarded = getForwardedProto(req);
  const proto =
    forwarded ?? (req.protocol === 'http' || req.protocol === 'https' ? req.protocol : 'https');
  return `${proto}://${safeHost}`;
}

export interface ApiRouteContext {
  db: DichtbijDatabase;
  config: AppConfig;
  ai: AIProvider;
  avatarDir: string;
  ssePool: SsePool;
  requireAdmin: RequestHandler;
  requireDisplay: RequestHandler;
  requireActiveCall: RequestHandler;
}
