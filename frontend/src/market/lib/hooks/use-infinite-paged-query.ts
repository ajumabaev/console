"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { registerPagedQueryMemoryClear } from "@/market/lib/account-local-state";
import {
  isQueryCacheFresh,
  isQueryCacheInvalidated,
  peekQueryCache,
  fetchQueryCache,
  writeQueryCache,
} from "@/market/lib/query-cache";

export type PagedResult<T> = {
  items: T[];
  total: number;
};

type CacheShape<T> = {
  items: T[];
  total: number;
  page?: number;
};

const lastByKey = new Map<string, CacheShape<unknown>>();
const MAX_PAGED_MEMORY_KEYS = 24;

function clearPagedQueryMemory(prefix?: string) {
  if (!prefix) {
    lastByKey.clear();
    return;
  }
  for (const key of [...lastByKey.keys()]) {
    if (key === prefix || key.startsWith(prefix)) lastByKey.delete(key);
  }
}

registerPagedQueryMemoryClear(clearPagedQueryMemory);

function readCache<T>(key: string): CacheShape<T> | undefined {
  return peekQueryCache<CacheShape<T>>(key) ?? (lastByKey.get(key) as CacheShape<T> | undefined);
}

function writeCache<T>(key: string, data: CacheShape<T>): void {
  if (lastByKey.has(key)) lastByKey.delete(key);
  lastByKey.set(key, data as CacheShape<unknown>);
  while (lastByKey.size > MAX_PAGED_MEMORY_KEYS) {
    const first = lastByKey.keys().next().value;
    if (first === undefined) break;
    lastByKey.delete(first);
  }
  writeQueryCache(key, data);
}

function observerRoot(el: HTMLElement): Element | null {
  let node: HTMLElement | null = el.parentElement;
  while (node && node !== document.body && node !== document.documentElement) {
    const overflowY = getComputedStyle(node).overflowY;
    if (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") return node;
    node = node.parentElement;
  }
  // Market storefront scrolls on `body` (shop.css) — treat as root when no inner scroller.
  if (typeof document !== "undefined") {
    const body = document.body;
    if (body) {
      const oy = getComputedStyle(body).overflowY;
      if (oy === "auto" || oy === "scroll" || oy === "overlay") return body;
    }
  }
  return null;
}

function rootBottom(el: HTMLElement) {
  const root = observerRoot(el);
  return root ? root.getBoundingClientRect().bottom : window.innerHeight;
}

type Options<T> = {
  key: string | null;
  pageSize?: number;
  enabled?: boolean;
  loadMoreEnabled?: boolean;
  staleMs?: number;
  refetchOnMount?: boolean;
  revalidate?: "ttl" | "on-invalidate";
  initialData?: CacheShape<T>;
  fetchPage: (page: number, pageSize: number) => Promise<PagedResult<T>>;
  getItemId: (item: T) => string | number;
};

const IO_ROOT_MARGIN = "480px 0px";
const IO_PREFETCH_PX = 480;

export function useInfinitePagedQuery<T>({
  key,
  pageSize = 12,
  enabled = true,
  loadMoreEnabled = true,
  staleMs = 60_000,
  refetchOnMount = true,
  revalidate = "ttl",
  initialData,
  fetchPage,
  getItemId,
}: Options<T>) {
  const cached = key ? readCache<T>(key) : undefined;
  const [items, setItems] = useState<T[]>(() => cached?.items ?? []);
  const [total, setTotal] = useState(() => cached?.total ?? 0);
  const [page, setPage] = useState(() => cached?.page ?? 1);
  const [loading, setLoading] = useState(() => enabled && !!key && cached === undefined);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [sentinelEl, setSentinelEl] = useState<HTMLDivElement | null>(null);
  const sentinelRef = useCallback((node: HTMLDivElement | null) => {
    setSentinelEl(node);
  }, []);
  const loadingMoreRef = useRef(false);
  const pageRef = useRef(cached?.page ?? 1);
  const totalRef = useRef(cached?.total ?? 0);
  const itemsLenRef = useRef(cached?.items.length ?? 0);
  const keyRef = useRef(key);
  const itemsRef = useRef(items);
  const fetchRef = useRef(fetchPage);
  const idRef = useRef(getItemId);
  const pageSizeRef = useRef(pageSize);
  const staleMsRef = useRef(staleMs);
  const revalidateRef = useRef(revalidate);
  const refetchOnMountRef = useRef(refetchOnMount);
  const loadMoreEnabledRef = useRef(loadMoreEnabled);

  pageRef.current = page;
  totalRef.current = total;
  itemsLenRef.current = items.length;
  keyRef.current = key;
  itemsRef.current = items;
  fetchRef.current = fetchPage;
  idRef.current = getItemId;
  pageSizeRef.current = pageSize;
  staleMsRef.current = staleMs;
  revalidateRef.current = revalidate;
  refetchOnMountRef.current = refetchOnMount;
  loadMoreEnabledRef.current = loadMoreEnabled;

  const hasMore = items.length < total;

  const applyCache = (hit: CacheShape<T>) => {
    setItems(hit.items);
    setTotal(hit.total);
    setPage(hit.page ?? 1);
    pageRef.current = hit.page ?? 1;
    totalRef.current = hit.total;
    itemsLenRef.current = hit.items.length;
    itemsRef.current = hit.items;
    setLoading(false);
  };

  const reload = useCallback(async () => {
    const keyNow = keyRef.current;
    if (!keyNow || !enabled) return;
    const cachedNow = readCache<T>(keyNow);
    const hasItems = itemsRef.current.length > 0 || cachedNow != null;
    if (!hasItems) setLoading(true);
    setError(null);
    try {
      const data = await fetchQueryCache(keyNow, async () => {
        const pageData = await fetchRef.current(1, pageSizeRef.current);
        return { items: pageData.items, total: pageData.total, page: 1 };
      });
      if (keyRef.current !== keyNow) return;
      setItems(data.items);
      setTotal(data.total);
      setPage(1);
      pageRef.current = 1;
      totalRef.current = data.total;
      itemsLenRef.current = data.items.length;
      writeCache(keyNow, { items: data.items, total: data.total, page: 1 });
    } catch (err) {
      if (keyRef.current === keyNow) setError(err);
      throw err;
    } finally {
      if (keyRef.current === keyNow) setLoading(false);
    }
  }, [enabled]);

  const loadMore = useCallback(async () => {
    const keyNow = keyRef.current;
    if (!keyNow || !enabled) return;
    if (!loadMoreEnabledRef.current) return;
    if (loadingMoreRef.current) return;
    if (itemsLenRef.current >= totalRef.current) return;

    loadingMoreRef.current = true;
    setLoadingMore(true);
    setError(null);
    const next = pageRef.current + 1;
    pageRef.current = next;
    try {
      const data = await fetchRef.current(next, pageSizeRef.current);
      if (keyRef.current !== keyNow) return;
      const arrived = data.items ?? [];
      const nextTotal = arrived.length === 0 ? itemsLenRef.current : Number(data.total) || itemsLenRef.current;
      setItems((prev) => {
        if (keyRef.current !== keyNow) return prev;
        const seen = new Set(prev.map((row) => String(idRef.current(row))));
        const merged = [...prev, ...arrived.filter((row) => !seen.has(String(idRef.current(row))))];
        itemsLenRef.current = merged.length;
        writeCache(keyNow, { items: merged, total: nextTotal, page: next });
        return merged;
      });
      setTotal(nextTotal);
      totalRef.current = nextTotal;
      setPage(next);
    } catch (err) {
      pageRef.current = next - 1;
      if (keyRef.current === keyNow) setError(err);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [enabled]);

  useLayoutEffect(() => {
    if (!key || !enabled) return;
    // Seed SSR / warm first page (skip empty placeholders — avoids stuck-empty grid).
    if (
      initialData &&
      ((initialData.items?.length ?? 0) > 0 || Number(initialData.total) > 0) &&
      !readCache<T>(key)
    ) {
      writeCache(key, initialData);
    }
    loadingMoreRef.current = false;
    setLoadingMore(false);
    const hit = readCache<T>(key);
    if (hit) {
      applyCache(hit);
      return;
    }
    setItems([]);
    setTotal(0);
    setPage(1);
    pageRef.current = 1;
    totalRef.current = 0;
    itemsLenRef.current = 0;
    itemsRef.current = [];
    loadingMoreRef.current = false;
    setLoadingMore(false);
    setLoading(true);
  }, [enabled, initialData, key]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    if (!key) return;
    const hit = readCache<T>(key);
    if (hit) {
      applyCache(hit);
      // Invalidated / session-restored entries always revalidate, even with SSR seed.
      if (!refetchOnMountRef.current && !isQueryCacheInvalidated(key)) return;
      const must =
        revalidateRef.current === "on-invalidate"
          ? isQueryCacheInvalidated(key)
          : !isQueryCacheFresh(key, staleMsRef.current);
      if (!must) return;
      void reload().catch(() => undefined);
      return;
    }
    void reload().catch(() => undefined);
  }, [key, enabled, reload]);

  useEffect(() => {
    if (!sentinelEl || !hasMore || loading || !loadMoreEnabled) return;
    const root = observerRoot(sentinelEl);
    const obs = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        if (loadingMoreRef.current) return;
        void loadMore();
      },
      { root, rootMargin: IO_ROOT_MARGIN, threshold: 0 },
    );
    obs.observe(sentinelEl);
    return () => obs.disconnect();
  }, [sentinelEl, hasMore, loadMore, loading, loadMoreEnabled]);

  useEffect(() => {
    if (!sentinelEl || !hasMore || loading || loadingMore || !loadMoreEnabled) return;
    const top = sentinelEl.getBoundingClientRect().top;
    if (top <= rootBottom(sentinelEl) + IO_PREFETCH_PX) {
      void loadMore();
    }
  }, [sentinelEl, hasMore, items.length, loading, loadingMore, loadMoreEnabled, loadMore]);

  return {
    items,
    total,
    loading,
    loadingMore,
    hasMore,
    error,
    sentinelRef,
    reload: () => reload().catch(() => undefined),
  };
}
