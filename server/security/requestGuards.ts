import type { NextFunction, Request, Response } from 'express';

export interface ProxyConfigEnv {
  isProduction: boolean;
  kService?: string;
  appletId?: string;
  nginxPort?: string;
}

/**
 * Determines the exact number of trusted reverse-proxy hops in front of Express:
 * - Local development (no Cloud Run / Nginx): 0 hops (do not trust arbitrary X-Forwarded-For)
 * - Standalone Cloud Run production: 1 hop (Google Cloud Run Load Balancer)
 * - AI Studio preview container (Cloud Run Load Balancer -> local Nginx -> Express): 2 hops
 */
export function resolveTrustProxyHops(env: ProxyConfigEnv): number {
  const hasLocalNginxProxy = !env.isProduction && Boolean(env.nginxPort);
  const isBehindCloudRunProxy = env.isProduction || Boolean(env.kService || env.appletId);
  if (!isBehindCloudRunProxy) {
    return 0;
  }
  return hasLocalNginxProxy ? 2 : 1;
}

export function normalizeClientIp(rawIp: string | undefined): string {
  const trimmed = (rawIp ?? '').trim();
  if (!trimmed) return 'unknown';
  if (trimmed.startsWith('::ffff:')) {
    return trimmed.slice(7);
  }
  return trimmed;
}

export class SlidingWindowRateLimiter {
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly maxTrackedIps: number;
  private readonly timestamps = new Map<string, number[]>();

  constructor(options?: { windowMs?: number; maxRequests?: number; maxTrackedIps?: number }) {
    this.windowMs = options?.windowMs ?? 60_000;
    this.maxRequests = options?.maxRequests ?? 20;
    this.maxTrackedIps = options?.maxTrackedIps ?? 10_000;
  }

  get size(): number {
    return this.timestamps.size;
  }

  pruneExpired(now = Date.now()): number {
    const windowStart = now - this.windowMs;
    let removed = 0;
    for (const [ip, hits] of this.timestamps) {
      const recent = hits.filter((ts) => ts > windowStart);
      if (recent.length === 0) {
        this.timestamps.delete(ip);
        removed += 1;
      } else if (recent.length !== hits.length) {
        this.timestamps.set(ip, recent);
      }
    }
    return removed;
  }

  isRateLimited(ip: string, now = Date.now()): boolean {
    const key = normalizeClientIp(ip);
    const windowStart = now - this.windowMs;
    const existing = this.timestamps.get(key);
    const recent = existing ? existing.filter((ts) => ts > windowStart) : [];

    // Move active IPs to the tail (LRU order) and bound total tracked IPs
    if (existing) {
      this.timestamps.delete(key);
    } else if (this.timestamps.size >= this.maxTrackedIps) {
      this.pruneExpired(now);
      while (this.timestamps.size >= this.maxTrackedIps) {
        const oldestKey = this.timestamps.keys().next().value;
        if (oldestKey === undefined) break;
        this.timestamps.delete(oldestKey);
      }
    }

    if (recent.length >= this.maxRequests) {
      this.timestamps.set(key, recent);
      return true;
    }

    recent.push(now);
    this.timestamps.set(key, recent);
    return false;
  }
}

export class IpConcurrencyLimiter {
  private readonly maxConcurrentPerIp: number;
  private readonly activeByIp = new Map<string, number>();
  private readonly activeDedupeKeys = new Set<string>();

  constructor(maxConcurrentPerIp = 2) {
    this.maxConcurrentPerIp = maxConcurrentPerIp;
  }

  getActiveCount(ip: string): number {
    return this.activeByIp.get(normalizeClientIp(ip)) ?? 0;
  }

  get totalTrackedIps(): number {
    return this.activeByIp.size;
  }

  acquire(
    ip: string,
    dedupeHash: string
  ): { ok: true; release: () => void } | { ok: false; reason: 'duplicate' | 'concurrency_limit' } {
    const normalizedIp = normalizeClientIp(ip);
    const dedupeKey = `${normalizedIp}:${dedupeHash}`;
    if (this.activeDedupeKeys.has(dedupeKey)) {
      return { ok: false, reason: 'duplicate' };
    }

    const currentCount = this.activeByIp.get(normalizedIp) ?? 0;
    if (currentCount >= this.maxConcurrentPerIp) {
      return { ok: false, reason: 'concurrency_limit' };
    }

    this.activeDedupeKeys.add(dedupeKey);
    this.activeByIp.set(normalizedIp, currentCount + 1);

    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      this.activeDedupeKeys.delete(dedupeKey);
      const nextCount = (this.activeByIp.get(normalizedIp) ?? 1) - 1;
      if (nextCount <= 0) {
        this.activeByIp.delete(normalizedIp);
      } else {
        this.activeByIp.set(normalizedIp, nextCount);
      }
    };

    return { ok: true, release };
  }
}

export function parseOriginUrl(value: string | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed === '*' || trimmed.toLowerCase() === 'null') {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function buildConfiguredOrigins(appUrl?: string, extraAllowedOrigins?: string): Set<string> {
  const origins = new Set<string>();
  const primary = parseOriginUrl(appUrl);
  if (primary) {
    origins.add(primary);
  }
  if (extraAllowedOrigins) {
    for (const candidate of extraAllowedOrigins.split(',')) {
      const parsed = parseOriginUrl(candidate);
      if (parsed) {
        origins.add(parsed);
      }
    }
  }
  return origins;
}

function getFirstHeaderToken(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return '';
  return raw.split(',')[0].trim();
}

export function getAllowedSameOrigins(
  req: Request,
  trustProxyHops: number,
  localNginxPort?: string
): Set<string> {
  const candidates = new Set<string>();
  const proto =
    trustProxyHops > 0
      ? getFirstHeaderToken(req.headers['x-forwarded-proto']) || req.protocol || 'http'
      : req.protocol || 'http';
  const normalizedProto = proto.toLowerCase() === 'https' ? 'https' : 'http';

  const forwardedHost =
    trustProxyHops > 0 ? getFirstHeaderToken(req.headers['x-forwarded-host']) : '';
  const effectiveHost = forwardedHost || getFirstHeaderToken(req.headers.host);
  if (!effectiveHost) {
    return candidates;
  }

  const primary = parseOriginUrl(`${normalizedProto}://${effectiveHost}`);
  if (primary) {
    candidates.add(primary);
  }

  // Local dev Nginx sets X-Forwarded-Host to $host (without :8080)
  if (
    localNginxPort &&
    normalizedProto === 'http' &&
    (effectiveHost === '127.0.0.1' || effectiveHost === 'localhost')
  ) {
    const withNginxPort = parseOriginUrl(`http://${effectiveHost}:${localNginxPort}`);
    if (withNginxPort) {
      candidates.add(withNginxPort);
    }
  }

  return candidates;
}

export function createApiCorsMiddleware(options: {
  configuredOrigins: Set<string>;
  trustProxyHops: number;
  localNginxPort?: string;
}) {
  return (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Vary', 'Origin');

    const rawOriginHeader = req.headers.origin;
    if (rawOriginHeader === undefined) {
      if (req.method === 'OPTIONS') {
        return res.status(204).end();
      }
      return next();
    }

    const rawOrigin = Array.isArray(rawOriginHeader) ? rawOriginHeader[0] : rawOriginHeader;
    const normalizedOrigin = parseOriginUrl(rawOrigin);
    const sameOrigins = getAllowedSameOrigins(
      req,
      options.trustProxyHops,
      options.localNginxPort
    );

    const isAllowed =
      normalizedOrigin !== null &&
      (options.configuredOrigins.has(normalizedOrigin) || sameOrigins.has(normalizedOrigin));

    if (!isAllowed || !normalizedOrigin) {
      return res.status(403).json({
        error: 'Cross-origin API requests are not permitted.',
      });
    }

    res.setHeader('Access-Control-Allow-Origin', normalizedOrigin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
    res.setHeader('Access-Control-Max-Age', '600');

    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    return next();
  };
}
