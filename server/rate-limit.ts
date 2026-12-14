import "server-only";
import { AppError } from "@/lib/errors";

/**
 * Fixed-window, in-memory rate limiter for public endpoints (per server instance).
 * Login uses a database-backed limiter instead (see server/auth/session.ts) so it holds across instances.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  if (buckets.size > 10_000) for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  bucket.count++;
  if (bucket.count > limit) throw new AppError("RATE_LIMITED", "Too many requests", 429);
}
