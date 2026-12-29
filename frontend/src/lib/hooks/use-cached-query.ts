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
  mutateQueryCache,
  peekQueryCache,
  pendingQueryCache,
  queryCacheEpoch,
  queryKeyMatchesPrefix,
  sameQueryPayload,
  subscribeQueryReload,
  writeQueryCache,
} from "@/lib/query-cache";

const MAX_BACKOFF_MS = 60_000;
const WAKE_COOLDOWN_MS = 1_000;

type UseCachedQueryOptions<T> = {
  staleMs?: number;
  /** Opt-in background polling interval while the tab is visible and online. */
  refreshMs?: number | ((data: NoInfer<T> | undefined) => number);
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
  options: UseCachedQueryOptions<T> = {},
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
  const keyRef = useRef(key);
  const ticketRef = useRef(0);
  keyRef.current = key;

  const [data, setData] = useState<T | undefined>(undefined);
  const [loading, setLoading] = useState(() => enabled && !!key);
  const [trackedKey, setTrackedKey] = useState(key);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const switched = trackedKey !== key;
  const cachedNow = switched ? readCached<T>(key) : undefined;
  if (switched) {
    setTrackedKey(key);
    setData(cachedNow);
    setLoading(enabled && !!key && cachedNow === undefined);
    setRefreshing(false);
    setError(null);
  }

  const resolved = switched ? cachedNow : data;
  dataRef.current = resolved;

  const refreshMs = options.refreshMs;
  const live = refreshMs !== undefined;
  const refreshMsRef = useRef(refreshMs);
  refreshMsRef.current = refreshMs;
  const rescheduleRef = useRef<(() => void) | null>(null);
  const refreshInterval =
    typeof refreshMs === "function" ? refreshMs(resolved) : refreshMs;

  const reload = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!key || !enabled) return;
      const requestKey = key;
      const ticket = ++ticketRef.current;
      const hasCached = peekQueryCache<T>(requestKey) !== undefined;
      const hasData = dataRef.current !== undefined || hasCached;
      const silent = opts?.silent ?? hasData;
      const current = () => ticket === ticketRef.current && requestKey === keyRef.current;

      if (!silent) setLoading(true);
      if (silent) setRefreshing(true);
      setError(null);

      const epoch = queryCacheEpoch(requestKey);
      try {
        const next = await fetchQueryCache(requestKey, () => fetcherRef.current());
        if (!current()) return;
        if (queryCacheEpoch(requestKey) !== epoch) {
          const mutated = peekQueryCache<T>(requestKey);
          if (mutated !== undefined) {
            dataRef.current = mutated;
            setData(mutated);
          }
          return;
        }
        dataRef.current = next;
        setData(next);
      } catch (err) {
        if (!current()) return;
        if (queryCacheEpoch(requestKey) !== epoch) return;
        setError(err);
      } finally {
        if (!current()) return;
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

  useEffect(() => {
    if (!live || !key || !enabled) return;

    const requestKey = key;
    let disposed = false;
    let timer: number | undefined;
    let running = false;
    let failures = 0;
    let lastStart = 0;

    const alive = () => !disposed && keyRef.current === requestKey;
    const active = () =>
      document.visibilityState === "visible" && navigator.onLine;

    const interval = () => {
      const option = refreshMsRef.current;
      const value =
        typeof option === "function" ? option(dataRef.current) : option;
      return value !== undefined && Number.isFinite(value) && value > 0
        ? value
        : 0;
    };

    const stop = () => {
      if (timer === undefined) return;
      window.clearTimeout(timer);
      timer = undefined;
    };

    const schedule = () => {
      stop();
      if (!alive() || running || !active()) return;
      const base = interval();
      if (!base) return;
      const delay =
        failures > 0
          ? Math.min(base * 2 ** Math.min(failures, 10), Math.max(base, MAX_BACKOFF_MS))
          : base;
      timer = window.setTimeout(() => {
        timer = undefined;
        void tick();
      }, delay);
    };

    const tick = async () => {
      if (!alive() || running || !active()) return;
      stop();
      running = true;
      lastStart = Date.now();
      const epoch = queryCacheEpoch(requestKey);
      try {
        const next = await fetchQueryCache(
          requestKey,
          () => fetcherRef.current(),
          { keepEqual: true },
        );
        if (!alive()) return;
        failures = 0;
        const value =
          queryCacheEpoch(requestKey) !== epoch
            ? (peekQueryCache<T>(requestKey) ?? next)
            : next;
        const prev = dataRef.current;
        if (prev !== undefined && sameQueryPayload(prev, value)) {
          if (value !== prev && peekQueryCache<T>(requestKey) === value) {
            writeQueryCache(requestKey, prev);
          }
        } else {
          dataRef.current = value;
          setData(value);
        }
        setError(null);
        setLoading(false);
      } catch (err) {
        if (!alive()) return;
        if (queryCacheEpoch(requestKey) !== epoch) return;
        failures += 1;
        if (
          dataRef.current === undefined &&
          peekQueryCache<T>(requestKey) === undefined
        ) {
          setError(err);
        }
      } finally {
        running = false;
        if (alive()) schedule();
      }
    };

    const resume = () => {
      if (!alive()) return;
      if (!active()) {
        stop();
        return;
      }
      if (running) return;
      if (
        interval() &&
        !isQueryCacheFresh(requestKey, staleMs) &&
        Date.now() - lastStart >= WAKE_COOLDOWN_MS
      ) {
        void tick();
        return;
      }
      if (timer === undefined) schedule();
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") resume();
      else stop();
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", resume);
    window.addEventListener("online", resume);
    window.addEventListener("offline", stop);

    rescheduleRef.current = schedule;

    const pending = pendingQueryCache(requestKey);
    if (pending) {
      running = true;
      lastStart = Date.now();
      void pending
        .then(
          () => undefined,
          () => {
            failures += 1;
          },
        )
        .finally(() => {
          running = false;
          if (alive()) schedule();
        });
    } else {
      schedule();
    }

    return () => {
      disposed = true;
      stop();
      rescheduleRef.current = null;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", resume);
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", stop);
    };
  }, [enabled, key, live, staleMs]);

  useEffect(() => {
    if (refreshInterval === undefined) return;
    rescheduleRef.current?.();
  }, [refreshInterval]);

  useEffect(() => {
    if (!key || !enabled) return;
    return subscribeQueryReload((prefix) => {
      if (!queryKeyMatchesPrefix(key, prefix)) return;
      void reload({ silent: true }).catch(() => {
        /* surfaced via error state */
      });
    });
  }, [enabled, key, reload]);

  const mutate = useCallback(
    (next: T | ((prev: T | undefined) => T)) => {
      if (!key) return;
      const sameKey = keyRef.current === key;
      const prev = sameKey ? dataRef.current : peekQueryCache<T>(key);
      const value =
        typeof next === "function"
          ? (next as (p: T | undefined) => T)(prev)
          : next;
      mutateQueryCache(key, value);
      if (!sameKey) return;
      dataRef.current = value;
      setData(value);
    },
    [key],
  );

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
    /** Key that `data` belongs to. A page change never exposes the previous page. */
    queryKey: key,
    error,
    reload: () => reload({ silent: true }),
    mutate,
  };
}