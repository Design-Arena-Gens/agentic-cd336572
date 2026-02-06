import { LRUCache } from "lru-cache";

const DEFAULT_TTL = 1000 * 60 * 60; // 1 hour

export const requestCache = new LRUCache<string, Promise<unknown>>({
  max: 500,
  ttl: DEFAULT_TTL,
});

export function withCache<T>(key: string, factory: () => Promise<T>, ttl = DEFAULT_TTL) {
  if (requestCache.has(key)) {
    return requestCache.get(key) as Promise<T>;
  }

  const valuePromise = factory()
    .then((value) => value)
    .catch((error) => {
      requestCache.delete(key);
      throw error;
    });

  requestCache.set(key, valuePromise, { ttl });
  return valuePromise;
}
