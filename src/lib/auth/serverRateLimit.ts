type RateLimitEntry = { count: number; resetAt: number };
type RateLimitGlobal = typeof globalThis & { wealthTrackRateLimits?: Map<string, RateLimitEntry> };

const globalStore = globalThis as RateLimitGlobal;
const rateLimits = globalStore.wealthTrackRateLimits ??= new Map<string, RateLimitEntry>();

const MAX_RATE_LIMIT_ENTRIES = 5000;

export function isRateLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (rateLimits.size >= MAX_RATE_LIMIT_ENTRIES) {
    rateLimits.forEach((v, k) => {
      if (v.resetAt <= now) rateLimits.delete(k);
    });
    if (rateLimits.size >= MAX_RATE_LIMIT_ENTRIES) {
      const oldest = rateLimits.keys().next();
      if (!oldest.done && oldest.value) rateLimits.delete(oldest.value);
    }
  }

  const entry = rateLimits.get(key);

  if (!entry || entry.resetAt <= now) {
    rateLimits.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }

  if (entry.count >= limit) return true;

  entry.count += 1;
  return false;
}