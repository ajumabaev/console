"use client";

type CacheEntry = {
  data: unknown;
  updatedAt: number;
};

type CacheBucket = {
  store: Map<string, CacheEntry>;
  inflight: Map<string, Promise<unknown>>;
  epochs?: Map<string, number>;
  hydrated: boolean;
  persistTimer: number;
};

const SESSION_KEY = "storebox-query-cache-v1";
const MAX_KEYS = 80;
const PERSIST_DEBOUNCE_MS = 200;

function getBucket(): CacheBucket {
  const g = globalThis as typeof globalThis & {
    __storeboxQueryCache?: CacheBucket;
  };
  if (!g.__storeboxQueryCache) {
    g.__storeboxQueryCache = {
      store: new Map(),
      inflight: new Map(),
      hydrated: false,
      persistTimer: 0,
    };
  }
  const bucket = g.__storeboxQueryCache;
  // Sync hydrate before first peek so reload paints from session, not skeleton.
  if (!bucket.hydrated && typeof window !== "undefined") {
    bucket.hydrated = true;
    hydrateFromSession(bucket);
  }
  return bucket;
}

/** Eager client hydrate when this module loads in the browser. */
if (typeof window !== "undefined") {
  getBucket();
}

function hydrateFromSession(bucket: CacheBucket): void {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Array<[string, CacheEntry]>;
    if (!Array.isArray(parsed)) return;
    for (const row of parsed) {
      if (!Array.isArray(row) || row.length !== 2) continue;
      const [key, entry] = row;
      if (typeof key !== "string" || !entry || typeof entry !== "object") continue;
      if (!("data" in entry) || typeof entry.updatedAt !== "number") continue;
      bucket.store.set(key, {
        data: entry.data,
        updatedAt: entry.updatedAt,
      });
    }
  } catch {
    /* ignore corrupt session cache */
  }
}

function schedulePersist(bucket: CacheBucket): void {
  if (typeof window === "undefined") return;
  if (bucket.persistTimer) window.clearTimeout(bucket.persistTimer);
  bucket.persistTimer = window.setTimeout(() => {
    bucket.persistTimer = 0;
    try {
      const rows = [...bucket.store.entries()].slice(-MAX_KEYS);
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(rows));
    } catch {
      /* quota / private mode */
    }
  }, PERSIST_DEBOUNCE_MS);
}

function clearSessionPersist(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export function peekQueryCache<T>(key: string): T | undefined {
  const hit = getBucket().store.get(key);
  return hit ? (hit.data as T) : undefined;
}

export function writeQueryCache<T>(key: string, data: T): void {
  const bucket = getBucket();
  const { store } = bucket;
  store.set(key, { data, updatedAt: Date.now() });
  if (store.size > MAX_KEYS) {
    const overflow = store.size - MAX_KEYS;
    const keys = store.keys();
    for (let i = 0; i < overflow; i += 1) {
      const next = keys.next();
      if (next.done) break;
      store.delete(next.value);
    }
  }
  schedulePersist(bucket);
}

function epochsOf(bucket: CacheBucket): Map<string, number> {
  if (!bucket.epochs) bucket.epochs = new Map();
  return bucket.epochs;
}

/** Mutation generation for a key. Changes whenever `mutateQueryCache` writes it. */
export function queryCacheEpoch(key: string): number {
  return epochsOf(getBucket()).get(key) ?? 0;
}

/** Write a local mutation and supersede any fetch already in flight for the key. */
export function mutateQueryCache<T>(key: string, data: T): void {
  const bucket = getBucket();
  const epochs = epochsOf(bucket);
  epochs.set(key, (epochs.get(key) ?? 0) + 1);
  writeQueryCache(key, data);
}

export function sameQueryPayload(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

export function pendingQueryCache(key: string): Promise<unknown> | undefined {
  return getBucket().inflight.get(key);
}

type QueryReloadListener = (prefix: string) => void;

const queryReloadListeners = new Set<QueryReloadListener>();

export function queryKeyMatchesPrefix(key: string, prefix: string): boolean {
  return key === prefix || key.startsWith(prefix);
}

/** Mounted `useCachedQuery` hooks subscribe so SSE can reload matching keys. */
export function subscribeQueryReload(listener: QueryReloadListener): () => void {
  queryReloadListeners.add(listener);
  return () => {
    queryReloadListeners.delete(listener);
  };
}

function bumpEpochsMatching(bucket: CacheBucket, prefix: string): void {
  const epochs = epochsOf(bucket);
  const keys = new Set<string>([
    ...bucket.store.keys(),
    ...bucket.inflight.keys(),
    ...epochs.keys(),
  ]);
  for (const key of keys) {
    if (!queryKeyMatchesPrefix(key, prefix)) continue;
    epochs.set(key, (epochs.get(key) ?? 0) + 1);
  }
}

/**
 * Mark matching keys stale, drop in-flight fetches, and ask mounted queries to reload.
 * REST remains the source of truth; this is only an invalidation signal.
 */
export function reloadQueryCache(prefix: string): void {
  const bucket = getBucket();
  bumpEpochsMatching(bucket, prefix);
  for (const key of [...bucket.inflight.keys()]) {
    if (queryKeyMatchesPrefix(key, prefix)) bucket.inflight.delete(key);
  }
  markQueryCacheStale(prefix);
  for (const listener of queryReloadListeners) listener(prefix);
}

export function markQueryCacheStale(prefixOrKey?: string): void {
  const bucket = getBucket();
  const { store } = bucket;
  if (!prefixOrKey) {
    for (const [key, entry] of store) {
      store.set(key, { ...entry, updatedAt: 0 });
    }
    schedulePersist(bucket);
    return;
  }
  for (const [key, entry] of store) {
    if (key === prefixOrKey || key.startsWith(prefixOrKey)) {
      store.set(key, { ...entry, updatedAt: 0 });
    }
  }
  schedulePersist(bucket);
}

export function invalidateQueryCache(prefixOrKey?: string): void {
  const bucket = getBucket();
  const { store, inflight } = bucket;
  if (!prefixOrKey) {
    store.clear();
    inflight.clear();
    clearSessionPersist();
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
  schedulePersist(bucket);
}

export function isQueryCacheFresh(key: string, staleMs: number): boolean {
  const hit = getBucket().store.get(key);
  if (!hit) return false;
  return Date.now() - hit.updatedAt < staleMs;
}

export async function fetchQueryCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: { keepEqual?: boolean },
): Promise<T> {
  const bucket = getBucket();
  const existing = bucket.inflight.get(key);
  if (existing) return existing as Promise<T>;

  const epochs = epochsOf(bucket);
  const epoch = epochs.get(key) ?? 0;
  const promise = fetcher()
    .then((data) => {
      const current = bucket.store.get(key);
      if ((epochs.get(key) ?? 0) !== epoch) {
        return (current?.data as T) ?? data;
      }
      if (options?.keepEqual && current && sameQueryPayload(current.data, data)) {
        const kept = current.data as T;
        writeQueryCache(key, kept);
        return kept;
      }
      writeQueryCache(key, data);
      return data;
    })
    .finally(() => {
      if (bucket.inflight.get(key) === promise) bucket.inflight.delete(key);
    });

  bucket.inflight.set(key, promise);
  return promise;
}

/** Cache key prefixes for invalidate on store select / logout. */
export const QUERY_KEYS = {
  meShell: "me:shell",
  meSettings: "me:settings",
  stores: "stores:list",
  publicConfig: "public:config",
  notifications: "notifications:list",
  billingSummary: "billing:summary",
  /** @deprecated Prefer real Phase2–5 keys. */
  dashboardMock: (page: string) => `dashboard:mock:${page}`,
  overview: (period = "7d", tz = "UTC") => `overview:${period}:${tz}`,
  products: "products:list",
  product: (id: number | string) => `products:detail:${id}`,
  categories: "categories:list",
  category: (id: number | string) => `categories:detail:${id}`,
  orders: "orders:list",
  order: (id: number | string) => `orders:detail:${id}`,
  customers: "customers:list",
  customer: (id: number | string) => `customers:detail:${id}`,
  customerOrders: (id: number | string) => `customers:orders:${id}`,
  customerActivity: (
    id: number | string,
    kind: string,
    period: string,
    page: number,
  ) => `customers:activity:${id}:${kind}:${period}:${page}`,
  customerSessions: (id: number | string, page: number, period: string) =>
    `customers:sessions:${id}:${page}:${period}`,
  bot: "bot:settings",
  botCommands: "bot:commands",
  botBroadcasts: "bot:broadcasts",
  botEvents: "bot:events",
  botActivity: (period: string, tz = "UTC") => `bot:activity:${period}:${tz}`,
  analyticsOverview: (period: string, tz = "UTC") =>
    `analytics:overview:${period}:${tz}`,
  analyticsSales: (period: string, granularity: string, tz = "UTC") =>
    `analytics:sales:${period}:${granularity}:${tz}`,
  analyticsProducts: (period: string, table: string, tz = "UTC") =>
    `analytics:products:${period}:${table}:${tz}`,
  analyticsCustomers: (period: string, series: string, tz = "UTC") =>
    `analytics:customers:${period}:${series}:${tz}`,
} as const;
