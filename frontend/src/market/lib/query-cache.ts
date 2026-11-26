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

/* ---------- sessionStorage persistence (reload → instant tabs, then SWR) ---------- */

const PERSIST_PREFIX = "storebox:qc:v1:";
/** Keys worth surviving a reload; everything else (ad-hoc searches, geo) stays memory-only. */
const PERSIST_KEY_PREFIXES = [
  "nav:",
  "catalog:products:",
  "search:meta:",
  "orders:",
  "product:detail:",
] as const;
const PERSIST_KEY_PATTERNS = [/^search:[a-z]{2}:newest$/];
const PERSIST_MAX_PRODUCT_DETAILS = 20;
const PERSIST_MAX_BYTES = 1_500_000;
const PERSIST_DEBOUNCE_MS = 600;

let persistTimer = 0;
let persistedHydrated = false;

function persistStorageKey(): string | null {
  if (typeof window === "undefined") return null;
  const parts = window.location.pathname.split("/");
  // `/s/{slug}/...` — one snapshot per store so stores never share nav/catalog.
  const slug = parts[1] === "s" ? (parts[2] || "").trim().toLowerCase() : "";
  return slug ? `${PERSIST_PREFIX}${slug}` : null;
}

function isPersistable(key: string): boolean {
  return (
    PERSIST_KEY_PREFIXES.some((prefix) => key.startsWith(prefix)) ||
    PERSIST_KEY_PATTERNS.some((pattern) => pattern.test(key))
  );
}

/** Infinite lists persist only their first page — keeps the snapshot small. */
function firstPageOnly(data: unknown): unknown {
  if (!data || typeof data !== "object") return data;
  const shape = data as { items?: unknown; page?: unknown };
  const page = Number(shape.page) || 1;
  if (!Array.isArray(shape.items) || page <= 1) return data;
  const perPage = Math.max(1, Math.ceil(shape.items.length / page));
  return { ...shape, items: shape.items.slice(0, perPage), page: 1 };
}

function flushPersistedQueryCache(): void {
  persistTimer = 0;
  const storageKey = persistStorageKey();
  if (!storageKey) return;
  const entries: Array<[string, unknown]> = [];
  let productDetails = 0;
  // Newest first so caps drop the oldest entries.
  for (const [key, entry] of [...getBucket().store.entries()].reverse()) {
    if (!isPersistable(key)) continue;
    if (key.startsWith("product:detail:")) {
      if (productDetails >= PERSIST_MAX_PRODUCT_DETAILS) continue;
      productDetails += 1;
    }
    entries.push([key, firstPageOnly(entry.data)]);
  }
  try {
    let raw = JSON.stringify(entries);
    while (raw.length > PERSIST_MAX_BYTES && entries.length > 0) {
      entries.pop();
      raw = JSON.stringify(entries);
    }
    window.sessionStorage.setItem(storageKey, raw);
  } catch {
    /* quota / private mode / non-serializable payload */
  }
}

function schedulePersist(): void {
  if (typeof window === "undefined" || !persistedHydrated || persistTimer) return;
  persistTimer = window.setTimeout(flushPersistedQueryCache, PERSIST_DEBOUNCE_MS);
}

/**
 * Restore the session snapshot into memory. Call after mount (never during render/SSR)
 * so hydration sees the same tree as the server. Restored entries are stale →
 * `useCachedQuery` / paged queries paint them instantly and revalidate in background.
 */
export function hydratePersistedQueryCache(): void {
  if (persistedHydrated || typeof window === "undefined") return;
  persistedHydrated = true;
  const storageKey = persistStorageKey();
  if (!storageKey) return;
  try {
    const raw = window.sessionStorage.getItem(storageKey);
    if (!raw) return;
    const entries = JSON.parse(raw) as unknown;
    if (!Array.isArray(entries)) return;
    const { store } = getBucket();
    // Stored newest-first — insert oldest-first so Map order stays LRU-like.
    for (const pair of [...entries].reverse()) {
      if (!Array.isArray(pair) || typeof pair[0] !== "string") continue;
      const [key, data] = pair as [string, unknown];
      if (!isPersistable(key) || store.has(key) || data === undefined) continue;
      store.set(key, { data, updatedAt: 0 });
    }
  } catch {
    /* corrupt snapshot */
  }
  window.addEventListener("pagehide", () => {
    if (persistTimer) window.clearTimeout(persistTimer);
    flushPersistedQueryCache();
  });
}

export function peekQueryCache<T>(key: string): T | undefined {
  const hit = getBucket().store.get(key);
  return hit ? (hit.data as T) : undefined;
}

export function writeQueryCache<T>(key: string, data: T): void {
  const { store } = getBucket();
  if (store.has(key)) store.delete(key);
  store.set(key, { data, updatedAt: Date.now() });
  if (isPersistable(key)) schedulePersist();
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
  schedulePersist();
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
