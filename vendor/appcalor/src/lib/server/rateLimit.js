// MVP-only: in-memory rate limiting werkt niet betrouwbaar in serverless of multi-instance productie.
const stores = new Map();

const getBucket = (key) => {
  const now = Date.now();
  const current = stores.get(key);

  if (current && current.resetAt > now) {
    return current;
  }

  const next = { count: 0, resetAt: now };
  stores.set(key, next);
  return next;
};

export function consumeRateLimit(key, { limit, windowMs }) {
  const safeKey = String(key ?? '').trim();
  const safeLimit = Math.max(1, Number(limit) || 1);
  const safeWindowMs = Math.max(1000, Number(windowMs) || 1000);
  const now = Date.now();

  const bucket = getBucket(safeKey);
  if (bucket.resetAt <= now) {
    bucket.count = 0;
  }
  if (bucket.resetAt <= now || bucket.resetAt === now) {
    bucket.resetAt = now + safeWindowMs;
  }

  bucket.count += 1;
  const remaining = Math.max(0, safeLimit - bucket.count);
  const retryAfterMs = Math.max(0, bucket.resetAt - now);

  if (bucket.count > safeLimit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs,
      limit: safeLimit
    };
  }

  return {
    allowed: true,
    remaining,
    retryAfterMs,
    limit: safeLimit
  };
}

export function peekRateLimit(key, { limit, windowMs }) {
  const safeKey = String(key ?? '').trim();
  const safeLimit = Math.max(1, Number(limit) || 1);
  const safeWindowMs = Math.max(1000, Number(windowMs) || 1000);
  const now = Date.now();
  const bucket = getBucket(safeKey);

  if (bucket.resetAt <= now) {
    return {
      allowed: true,
      remaining: safeLimit,
      retryAfterMs: safeWindowMs,
      limit: safeLimit
    };
  }

  const remaining = Math.max(0, safeLimit - bucket.count);
  return {
    allowed: bucket.count < safeLimit,
    remaining,
    retryAfterMs: Math.max(0, bucket.resetAt - now),
    limit: safeLimit
  };
}

export function clearRateLimitStore() {
  stores.clear();
}
