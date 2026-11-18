"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  fetchQueryCache,
  isQueryCacheFresh,
  peekQueryCache,
  writeQueryCache,
} from "@/lib/query-cache";

type UseCachedQueryOptions = {
  staleMs?: number;
  enabled?: boolean;
};

/**
 * Cache-backed query. Initial state is always empty on SSR + first client
 * paint (avoids hydration mismatch with sessionStorage). Cache is adopted in
 * useLayoutEffect before paint — soft-nav stays instant, reload skips skeleton.
 */
export function useCachedQuery<T>(
  key: string | null,
  fetcher: () => Promise<T>,
  options: UseCachedQueryOptions = {},
) {
  const staleMs = options.staleMs ?? 45_000;
  const enabled = options.enabled ?? true;
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const dataRef = useRef<T | undefined>(undefined);

  const [data, setData] = useState<T | undefined>(undefined);
  const [loading, setLoading] = useState(() => Boolean(enabled && key));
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

  // Adopt session/memory cache before paint (SSR HTML still matched empty state).
  useLayoutEffect(() => {
    if (!key || !enabled) {
      setLoading(false);
      return;
    }
    const hit = peekQueryCache<T>(key);
    if (hit !== undefined) {
      setData(hit);
      setLoading(false);
    }
  }, [enabled, key]);

  useEffect(() => {
    if (!key || !enabled) {
      setLoading(false);
      return;
    }

    const hit = peekQueryCache<T>(key);
    if (hit !== undefined) {
      setData(hit);
      setLoading(false);
      if (isQueryCacheFresh(key, staleMs)) return;
      void reload({ silent: true }).catch(() => {
        /* surfaced via error state */
      });
      return;
    }

    if (dataRef.current === undefined) {
      void reload({ silent: false }).catch(() => {
        /* surfaced via error state */
      });
      return;
    }

    void reload({ silent: true }).catch(() => {
      /* surfaced via error state */
    });
  }, [enabled, key, reload, staleMs]);

  const mutate = useCallback(
    (next: T | ((prev: T | undefined) => T)) => {
      if (!key) return;
      setData((prev) => {
        const value =
          typeof next === "function"
            ? (next as (p: T | undefined) => T)(prev)
            : next;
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
