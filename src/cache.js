const values = new Map();
const pending = new Map();
const MAX_CACHE_ENTRIES = 500;

function trimCache(now) {
  for (const [key, entry] of values) {
    if (entry.expiresAt <= now) values.delete(key);
  }
  while (values.size > MAX_CACHE_ENTRIES) {
    const oldestKey = values.keys().next().value;
    if (oldestKey === undefined) break;
    values.delete(oldestKey);
  }
}

export async function cached(key, ttlMs, loader) {
  const now = Date.now();
  const entry = values.get(key);
  if (entry && entry.expiresAt > now) return entry.value;
  if (pending.has(key)) return pending.get(key);

  const promise = (async () => {
    try {
      const value = await loader();
      values.delete(key);
      values.set(key, { value, expiresAt: Date.now() + ttlMs });
      trimCache(Date.now());
      return value;
    } finally {
      pending.delete(key);
    }
  })();
  pending.set(key, promise);
  return promise;
}

export function clearCache(prefix = '') {
  for (const key of values.keys()) if (key.startsWith(prefix)) values.delete(key);
}
