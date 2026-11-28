type Bucket = { count: number; resetAt: number };

export type RateLimiter = {
  /** Records one request and reports whether it is within the budget. */
  check(key: string, now?: number): boolean;
};

const DEFAULT_MAX_KEYS = 1000;

/**
 * Fixed-window, in-memory rate limiter. It is a per-isolate abuse brake for
 * the paid AI endpoint, not a global quota: Workers isolates do not share
 * memory, so platform-level limits should back it up in production.
 * Expired buckets are swept once the map exceeds `maxKeys` to bound memory.
 */
export function createRateLimiter({
  limit,
  windowMs,
  maxKeys = DEFAULT_MAX_KEYS,
}: {
  limit: number;
  windowMs: number;
  maxKeys?: number;
}): RateLimiter {
  const buckets = new Map<string, Bucket>();
  return {
    check(key, now = Date.now()) {
      const bucket = buckets.get(key);
      const active = bucket && bucket.resetAt > now ? bucket : null;
      if (active && active.count >= limit) return false;
      if (buckets.size > maxKeys)
        for (const [storedKey, stored] of buckets)
          if (stored.resetAt <= now) buckets.delete(storedKey);
      buckets.set(
        key,
        active
          ? { ...active, count: active.count + 1 }
          : { count: 1, resetAt: now + windowMs },
      );
      return true;
    },
  };
}
