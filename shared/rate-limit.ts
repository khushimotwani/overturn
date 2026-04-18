import type { Context, MiddlewareHandler } from "hono";

// In-memory sliding-window rate limiter. Good enough for single-gateway demo.
// For multi-instance prod: back this with Redis INCR + TTL.

interface Bucket {
  windowStart: number;
  count: number;
}

const buckets = new Map<string, Bucket>();

function ipOf(c: Context): string {
  const hdr =
    c.req.header("x-forwarded-for") ??
    c.req.header("x-real-ip") ??
    "unknown";
  return hdr.split(",")[0]!.trim();
}

export interface RateLimitOpts {
  windowSec: number;
  max: number;
  keyPrefix: string;
}

const DISABLED = process.env.DISABLE_RATE_LIMIT === "1";

export function rateLimit(opts: RateLimitOpts): MiddlewareHandler {
  return async (c, next) => {
    if (DISABLED) return next();
    const key = `${opts.keyPrefix}:${ipOf(c)}`;
    const now = Date.now();
    const windowMs = opts.windowSec * 1000;
    const b = buckets.get(key);
    if (!b || now - b.windowStart >= windowMs) {
      buckets.set(key, { windowStart: now, count: 1 });
    } else {
      b.count += 1;
      if (b.count > opts.max) {
        const retryAfter = Math.ceil((b.windowStart + windowMs - now) / 1000);
        c.header("Retry-After", String(retryAfter));
        return c.json(
          { error: "too many requests", retryAfterSec: retryAfter },
          429,
        );
      }
    }
    return next();
  };
}

// Periodic cleanup so the Map doesn't grow unbounded.
const CLEANUP_MS = 5 * 60_000;
if (process.env.NODE_ENV !== "test") {
  setInterval(() => {
    const now = Date.now();
    for (const [k, b] of buckets) {
      if (now - b.windowStart > 15 * 60_000) buckets.delete(k);
    }
  }, CLEANUP_MS).unref?.();
}
