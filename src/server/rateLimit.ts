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

export function isTrustedProxyAddress(rawAddress: string | undefined): boolean {
  if (!rawAddress) return false;
  const addr = rawAddress.trim().toLowerCase();
  // Strip IPv4-mapped IPv6 prefix (e.g. ::ffff:127.0.0.1)
  const ip = addr.startsWith('::ffff:') ? addr.slice(7) : addr;
  if (ip === '::1' || ip === 'localhost') return true;
  // IPv6 Unique Local Address (fc00::/7 — includes Fly.io internal fdaa::/16 proxy) & link-local
  if (ip.includes(':') && (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:'))) {
    return true;
  }
  // IPv4 loopback & RFC1918 private ranges (nginx/Caddy/Docker/Fly internal)
  if (ip.startsWith('127.') || ip.startsWith('10.') || ip.startsWith('192.168.')) return true;
  if (ip.startsWith('172.')) {
    const second = Number(ip.split('.')[1]);
    if (Number.isInteger(second) && second >= 16 && second <= 31) return true;
  }
  return false;
}

/**
 * Returns the sanitized proxy protocol ('http' | 'https') ONLY when the request
 * arrived from a loopback or private reverse-proxy address.
 */
export function getForwardedProto(req: Request): 'http' | 'https' | undefined {
  const remote = req.socket?.remoteAddress || req.ip;
  if (!isTrustedProxyAddress(remote)) return undefined;
  const raw = req.header('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  if (raw === 'http' || raw === 'https') return raw;
  return undefined;
}

export function getClientIp(req: Request): string {
  const remote = req.socket?.remoteAddress || req.ip || 'unknown';
  if (isTrustedProxyAddress(remote)) {
    const flyIp = req.header('fly-client-ip')?.trim();
    if (flyIp) return flyIp;

    const forwarded = req.header('x-forwarded-for');
    if (forwarded) {
      const first = forwarded.split(',')[0]?.trim();
      if (first) return first;
    }
  }
  return remote;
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
