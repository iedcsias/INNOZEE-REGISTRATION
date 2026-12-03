const store = globalThis.__rateLimitStore || new Map();
globalThis.__rateLimitStore = store;

export function getClientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return request.headers.get('x-real-ip') || 'local';
}

export function isRateLimited(bucket, ip, max, windowMs) {
  const now = Date.now();

  // Periodically prune expired entries to prevent unbounded memory growth
  if (store.size > 500) {
    for (const [k, times] of store.entries()) {
      if (!times.length || now - times[times.length - 1] > 3600000) {
        store.delete(k);
      }
    }
  }

  const key = `${bucket}:${ip}`;
  const attempts = (store.get(key) || []).filter((t) => now - t < windowMs);
  if (attempts.length >= max) {
    store.set(key, attempts);
    return true;
  }
  attempts.push(now);
  store.set(key, attempts);
  return false;
}
