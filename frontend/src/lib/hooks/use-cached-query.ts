"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  usePlatformQueriesEnabled,
  useStoreQueriesEnabled,
} from "@/lib/dashboard-gate";
import {
  fetchQueryCache,
  isQueryCacheFresh,
  peekQueryCache,
  writeQueryCache,
} from "@/lib/query-cache";

type UseCachedQueryOptions = {
  staleMs?: number;
  enabled?: boolean;
  /** Skip plan/market gate (shell/me/notifications that must run while gated). */
  bypassStoreGate?: boolean;
  /** Use platform admin gate instead of merchant store gate. */
  platformScope?: boolean;
};

/**
 * Cache-backed query. Initial state is always empty on SSR + first client
 * paint (avoids hydration mismatch with sessionStorage). Cache is adopted in
 * useLayoutEffect before paint — soft-nav stays instant, reload skips skeleton.
 * Store APIs stay idle while plan/market gates block (unless bypassStoreGate).
 */
export function useCachedQuery<T>(
  key: string | null,
  fetcher: () => Promise<T>,
  options: UseCachedQueryOptions = {},
) {
  const staleMs = options.staleMs ?? 45_000;
  const storeQueriesEnabled = useStoreQueriesEnabled();
  const platformQueriesEnabled = usePlatformQueriesEnabled();
  const enabled =
    (options.enabled ?? true) &&
    (options.bypassStoreGate
      ? true
      : options.platformScope
        ? platformQueriesEnabled
        : storeQueriesEnabled);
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
        /* Keep rejection local — callers use `error` state / QueryError. */
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [enabled, key],
  );

  // Adopt session/memory cache before paint (SSR HTML still matched empty state).
  // On key change without a hit, keep previous data and mark refreshing — avoids
  // empty-state / skeleton flashes (analytics product table tabs, etc.).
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
      if (!isQueryCacheFresh(key, staleMs)) setRefreshing(true);
      return;
    }
    if (dataRef.current === undefined) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
  }, [enabled, key, staleMs]);

  useEffect(() => {
    if (!key || !enabled) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const hit = peekQueryCache<T>(key);
    if (hit !== undefined) {
      setData(hit);
      setLoading(false);
      if (isQueryCacheFresh(key, staleMs)) {
        setRefreshing(false);
        return;
      }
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
