const memoryCache = new Map<string, unknown>();

export function getCached<T>(key: string): T | undefined {
  return memoryCache.get(key) as T | undefined;
}

export function setCached<T>(key: string, value: T): void {
  memoryCache.set(key, value);
}

export function invalidateCache(prefix?: string): void {
  if (!prefix) {
    memoryCache.clear();
    return;
  }
  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  }
}
