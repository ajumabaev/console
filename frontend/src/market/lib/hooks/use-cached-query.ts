"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import {
  fetchQueryCache,
  isQueryCacheFresh,
  isQueryCacheInvalidated,
  peekQueryCache,
  writeQueryCache,
} from "@/market/lib/query-cache";

type UseCachedQueryOptions = {
  staleMs?: number;
  enabled?: boolean;
  /** ttl — background refetch when staleMs elapsed; on-invalidate — refetch only after markQueryCacheStale */
  revalidate?: "ttl" | "on-invalidate";
};

function shouldRevalidate(key: string, staleMs: number, mode: "ttl" | "on-invalidate"): boolean {
  if (mode === "on-invalidate") return isQueryCacheInvalidated(key);
  return !isQueryCacheFresh(key, staleMs);
}

export function useCachedQuery<T>(
  key: string | null,
  fetcher: () => Promise<T>,
  options: UseCachedQueryOptions = {},
) {
  const revalidate = options.revalidate ?? "ttl";
  const staleMs =
    revalidate === "on-invalidate" ? (options.staleMs ?? Infinity) : (options.staleMs ?? 45_000);
  const enabled = options.enabled ?? true;
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const dataRef = useRef<T | undefined>(undefined);

  const cached = key ? peekQueryCache<T>(key) : undefined;
  const [data, setData] = useState<T | undefined>(cached);
  const [loading, setLoading] = useState(enabled && !!key && cached === undefined);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);

  dataRef.current = data;

  const reload = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!key || !enabled) return;
      const hasCached = peekQueryCache<T>(key) !== undefined;
      const hasData = dataRef.current !== undefined || hasCached;
      const silent = opts?.silent ?? hasData;

      if (!silent) setLoading(true);
      if (silent) setRefreshing(true);
      setError(null);

      try {
        const next = await fetchQueryCache(key, () => fetcherRef.current());
        setData(next);
      } catch (err) {
        setError(err);
        throw err;
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [enabled, key],
  );

  useLayoutEffect(() => {
    if (!key || !enabled) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const hit = peekQueryCache<T>(key);
    if (hit !== undefined) {
      setData(hit);
      setLoading(false);
      setRefreshing(
        revalidate === "on-invalidate"
          ? isQueryCacheInvalidated(key)
          : !isQueryCacheFresh(key, staleMs),
      );
      return;
    }

    setData(undefined);
    setLoading(true);
    setRefreshing(false);
  }, [enabled, key, revalidate, staleMs]);

  useEffect(() => {
    if (!key || !enabled) {
      setLoading(false);
      return;
    }

    const hit = peekQueryCache<T>(key);
    if (hit !== undefined) {
      setData(hit);
      setLoading(false);
      if (!shouldRevalidate(key, staleMs, revalidate)) return;
      void reload({ silent: true }).catch(() => {
        /* surfaced via error state if needed */
      });
      return;
    }

    void reload({ silent: false }).catch(() => {
      /* surfaced via error state */
    });
  }, [enabled, key, reload, revalidate, staleMs]);

  const mutate = useCallback(
    (next: T | ((prev: T | undefined) => T)) => {
      if (!key) return;
      setData((prev) => {
        const value = typeof next === "function" ? (next as (p: T | undefined) => T)(prev) : next;
        writeQueryCache(key, value);
        return value;
      });
    },
    [key],
  );

  return {
    data,
    loading,
    refreshing,
    error,
    reload: () => reload({ silent: true }),
    mutate,
  };
}
