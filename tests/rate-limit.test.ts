import { describe, expect, test } from "vitest";
import { createRateLimiter } from "../lib/rate-limit.ts";

describe("createRateLimiter", () => {
  test("allows requests up to the limit and then blocks", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });
    expect(limiter.check("visitor", 0)).toBe(true);
    expect(limiter.check("visitor", 10)).toBe(true);
    expect(limiter.check("visitor", 20)).toBe(false);
  });

  test("tracks each visitor separately", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });
    expect(limiter.check("a", 0)).toBe(true);
    expect(limiter.check("b", 0)).toBe(true);
    expect(limiter.check("a", 1)).toBe(false);
  });

  test("starts a fresh window once the previous one expires", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });
    expect(limiter.check("visitor", 0)).toBe(true);
    expect(limiter.check("visitor", 999)).toBe(false);
    expect(limiter.check("visitor", 1000)).toBe(true);
  });

  test("a blocked request does not extend the window", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });
    limiter.check("visitor", 0);
    limiter.check("visitor", 900);
    expect(limiter.check("visitor", 1000)).toBe(true);
  });

  test("sweeps expired buckets when the key budget is exceeded", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 10, maxKeys: 2 });
    for (const key of ["a", "b", "c"]) limiter.check(key, 0);
    // All three windows have expired; the next call sweeps them and every
    // visitor, including a new one, is admitted again.
    expect(limiter.check("d", 100)).toBe(true);
    expect(limiter.check("a", 100)).toBe(true);
  });
});
