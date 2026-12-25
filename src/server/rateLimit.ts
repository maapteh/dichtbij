import type { Request } from 'express';

export interface AuthRateLimiterOptions {
  /** Maximum failed auth attempts allowed per IP within windowMs (default: 10). */
  maxFailures?: number;
  /** Sliding/fixed window duration in milliseconds (default: 15 minutes). */
  windowMs?: number;
  /** Cap tracked IPs to prevent unbounded memory growth under distributed scans. */
  maxTrackedIps?: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

export interface AuthRateLimiter {
  check(req: Request): { blocked: boolean; retryAfterSec: number };
  recordFailure(req: Request): void;
  clear(req: Request): void;
}

export function getClientIp(req: Request): string {
  const flyIp = req.header('fly-client-ip')?.trim();
  if (flyIp) return flyIp;

  const forwarded = req.header('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }

  return req.socket?.remoteAddress || req.ip || 'unknown';
}

export function createAuthRateLimiter(options: AuthRateLimiterOptions = {}): AuthRateLimiter {
  const maxFailures = options.maxFailures ?? 10;
  const windowMs = options.windowMs ?? 15 * 60 * 1000;
  const maxTrackedIps = options.maxTrackedIps ?? 10_000;
  const buckets = new Map<string, Bucket>();

  const pruneExpired = (now: number) => {
    for (const [ip, bucket] of buckets) {
      if (bucket.resetAt <= now) {
        buckets.delete(ip);
      }
    }
  };

  return {
    check(req: Request) {
      const now = Date.now();
      const ip = getClientIp(req);
      const bucket = buckets.get(ip);
      if (!bucket) return { blocked: false, retryAfterSec: 0 };
      if (bucket.resetAt <= now) {
        buckets.delete(ip);
        return { blocked: false, retryAfterSec: 0 };
      }
      if (bucket.count >= maxFailures) {
        return {
          blocked: true,
          retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
        };
      }
      return { blocked: false, retryAfterSec: 0 };
    },

    recordFailure(req: Request) {
      const now = Date.now();
      const ip = getClientIp(req);
      const existing = buckets.get(ip);
      if (existing && existing.resetAt > now) {
        existing.count += 1;
        return;
      }
      if (buckets.size >= maxTrackedIps) {
        pruneExpired(now);
        if (buckets.size >= maxTrackedIps) {
          const oldestKey = buckets.keys().next().value;
          if (oldestKey !== undefined) {
            buckets.delete(oldestKey);
          }
        }
      }
      buckets.set(ip, { count: 1, resetAt: now + windowMs });
    },

    clear(req: Request) {
      buckets.delete(getClientIp(req));
    },
  };
}
