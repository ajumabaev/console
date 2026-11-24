"use client";

type CacheEntry = {
  data: unknown;
  updatedAt: number;
};

type CacheBucket = {
  store: Map<string, CacheEntry>;
  inflight: Map<string, Promise<unknown>>;
};

function getBucket(): CacheBucket {
  const g = globalThis as typeof globalThis & { __storeboxMarketQueryCache?: CacheBucket };
  if (!g.__storeboxMarketQueryCache) {
    g.__storeboxMarketQueryCache = {
      store: new Map(),
      inflight: new Map(),
    };
  }
  return g.__storeboxMarketQueryCache;
}

export function peekQueryCache<T>(key: string): T | undefined {
  const hit = getBucket().store.get(key);
  return hit ? (hit.data as T) : undefined;
}

export function writeQueryCache<T>(key: string, data: T): void {
  const { store } = getBucket();
  store.set(key, { data, updatedAt: Date.now() });
  // Bound session growth from filter-key churn.
  const MAX = 80;
  if (store.size > MAX) {
    const overflow = store.size - MAX;
    const keys = store.keys();
    for (let i = 0; i < overflow; i += 1) {
      const next = keys.next();
      if (next.done) break;
      store.delete(next.value);
    }
  }
}

export function markQueryCacheStale(prefixOrKey?: string): void {
  const { store } = getBucket();
  if (!prefixOrKey) {
    for (const [key, entry] of store) {
      store.set(key, { ...entry, updatedAt: 0 });
    }
    return;
  }
  for (const [key, entry] of store) {
    if (key === prefixOrKey || key.startsWith(prefixOrKey)) {
      store.set(key, { ...entry, updatedAt: 0 });
    }
  }
}

export function invalidateQueryCache(prefixOrKey?: string): void {
  const { store, inflight } = getBucket();
  if (!prefixOrKey) {
    store.clear();
    inflight.clear();
    return;
  }
  for (const key of [...store.keys()]) {
    if (key === prefixOrKey || key.startsWith(prefixOrKey)) {
      store.delete(key);
    }
  }
  for (const key of [...inflight.keys()]) {
    if (key === prefixOrKey || key.startsWith(prefixOrKey)) {
      inflight.delete(key);
    }
  }
}

export function isQueryCacheFresh(key: string, staleMs: number): boolean {
  const hit = getBucket().store.get(key);
  if (!hit) return false;
  if (hit.updatedAt <= 0) return false;
  if (!Number.isFinite(staleMs) || staleMs === Infinity) return true;
  return Date.now() - hit.updatedAt < staleMs;
}

/** `markQueryCacheStale` sets `updatedAt` to 0 — triggers revalidate in on-invalidate mode. */
export function isQueryCacheInvalidated(key: string): boolean {
  const hit = getBucket().store.get(key);
  return Boolean(hit && hit.updatedAt <= 0);
}

const FETCH_CACHE_TIMEOUT_MS = 28_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  if (ms <= 0 || typeof window === "undefined") return promise;
  return new Promise<T>((resolve, reject) => {
    const id = window.setTimeout(() => {
      reject(new Error(`QUERY_CACHE_TIMEOUT:${ms}`));
    }, ms);
    promise.then(
      (value) => {
        window.clearTimeout(id);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(id);
        reject(err);
      },
    );
  });
}

export async function fetchQueryCache<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const bucket = getBucket();
  const existing = bucket.inflight.get(key);
  if (existing) return existing as Promise<T>;

  const run =
    typeof window !== "undefined"
      ? () => withTimeout(fetcher(), FETCH_CACHE_TIMEOUT_MS)
      : fetcher;

  const promise = run()
    .then((data) => {
      writeQueryCache(key, data);
      return data;
    })
    .finally(() => {
      bucket.inflight.delete(key);
    });

  bucket.inflight.set(key, promise);
  return promise;
}
