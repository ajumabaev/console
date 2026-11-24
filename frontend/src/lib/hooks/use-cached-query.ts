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

function readCached<T>(key: string | null): T | undefined {
  if (!key || typeof window === "undefined") return undefined;
  return peekQueryCache<T>(key);
}

/**
 * Cache-backed query (dashboard). Seeds from session/memory cache on client
 * so soft-nav paints instantly; skeleton only on true cold miss.
 * SSR first paint stays empty — useLayoutEffect adopts cache before paint when possible.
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

  const [data, setData] = useState<T | undefined>(() => readCached<T>(key));
  const [loading, setLoading] = useState(
    () => enabled && !!key && readCached<T>(key) === undefined,
  );
  const [trackedKey, setTrackedKey] = useState(key);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);

  if (trackedKey !== key) {
    setTrackedKey(key);
    const hit = readCached<T>(key);
    setData(hit);
    setLoading(enabled && !!key && hit === undefined);
    setRefreshing(false);
    setError(null);
  }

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
      setRefreshing(!isQueryCacheFresh(key, staleMs));
      return;
    }
    if (dataRef.current === undefined) {
      setLoading(true);
      setRefreshing(false);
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

  const resolved =
    data ?? (key ? peekQueryCache<T>(key) : undefined);
  const awaitingGate =
    !options.bypassStoreGate &&
    (options.platformScope
      ? !platformQueriesEnabled
      : !storeQueriesEnabled);
  const coldLoad =
    !!key &&
    resolved === undefined &&
    (loading || enabled || awaitingGate);

  return {
    data: resolved,
    loading,
    refreshing,
    coldLoad,
    /** Last key applied to `data` (guards charts while period/key changes in flight). */
    queryKey: trackedKey,
    error,
    reload: () => reload({ silent: true }),
    mutate,
  };
}