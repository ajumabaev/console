"use client";

import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { getApiOrigin } from "@/lib/api-client";
import {
  OPS_CUSTOMER_QUERY_PREFIXES,
  OPS_EVENTS_FALLBACK_MS,
  OPS_EVENTS_PATH,
  OPS_ORDER_QUERY_PREFIXES,
  opsEventsPrefixesForReason,
  parseOpsSseData,
  type OpsEventsInvalidateReason,
} from "@/lib/ops-api";
import { startOpsEventsCoordinator } from "@/lib/ops-events-leader";
import { isOpsMockClient } from "@/lib/ops-mock";
import { reloadQueryCache } from "@/lib/query-cache";

const RETRY_MIN_MS = 1_000;
const RETRY_MAX_MS = 30_000;
const SSE_RELOAD_DEBOUNCE_MS = 400;

const OpsEventsLiveContext = createContext(false);

export function OpsEventsLiveProvider({
  live,
  children,
}: {
  live: boolean;
  children: ReactNode;
}) {
  return createElement(OpsEventsLiveContext.Provider, { value: live }, children);
}

/** `undefined` while the ops SSE stream is connected; 60s only as a visible-query fallback. */
export function useOpsFallbackRefreshMs(): number | undefined {
  return useContext(OpsEventsLiveContext) ? undefined : OPS_EVENTS_FALLBACK_MS;
}

function reloadPrefixes(prefixes: readonly string[]): void {
  for (const prefix of prefixes) reloadQueryCache(prefix);
}

function reloadActiveOpsQueries(): void {
  reloadPrefixes(OPS_ORDER_QUERY_PREFIXES);
  reloadPrefixes(OPS_CUSTOMER_QUERY_PREFIXES);
}

/**
 * One EventSource for the ops shell. Extra tabs in the same browser share the
 * leader stream. Returns whether the stream is live.
 * REST payloads stay the source of truth; frames only invalidate query keys.
 */
export function useOpsEvents(enabled: boolean): boolean {
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") {
      setLive(false);
      return;
    }

    if (isOpsMockClient()) {
      setLive(true);
      return;
    }

    if (typeof EventSource === "undefined") {
      setLive(false);
      return;
    }

    let disposed = false;
    let source: EventSource | null = null;
    let retryTimer: number | undefined;
    let retryMs = RETRY_MIN_MS;
    let dropped = false;
    let debounceTimer: number | undefined;
    let holdingStream = false;
    const pendingPrefixes = new Set<string>();

    const closeSource = () => {
      if (!source) return;
      const current = source;
      source = null;
      current.close();
    };

    const clearRetry = () => {
      if (retryTimer === undefined) return;
      window.clearTimeout(retryTimer);
      retryTimer = undefined;
    };

    const flushPendingPrefixes = () => {
      debounceTimer = undefined;
      if (disposed || pendingPrefixes.size === 0) {
        pendingPrefixes.clear();
        return;
      }
      const prefixes = [...pendingPrefixes];
      pendingPrefixes.clear();
      reloadPrefixes(prefixes);
    };

    const queuePrefixes = (prefixes: readonly string[]) => {
      for (const prefix of prefixes) pendingPrefixes.add(prefix);
      if (debounceTimer !== undefined) return;
      debounceTimer = window.setTimeout(flushPendingPrefixes, SSE_RELOAD_DEBOUNCE_MS);
    };

    const queueReason = (reason: OpsEventsInvalidateReason) => {
      for (const prefixes of opsEventsPrefixesForReason(reason)) {
        queuePrefixes(prefixes);
      }
    };

    const scheduleRetry = () => {
      if (disposed || !holdingStream || retryTimer !== undefined) return;
      const delay = retryMs;
      retryMs = Math.min(retryMs * 2, RETRY_MAX_MS);
      retryTimer = window.setTimeout(() => {
        retryTimer = undefined;
        connect();
      }, delay);
    };

    const markDown = () => {
      setLive(false);
      dropped = true;
      coordinator?.publishLive(false);
    };

    const connect = () => {
      if (disposed || !holdingStream) return;
      closeSource();

      let next: EventSource;
      try {
        next = new EventSource(`${getApiOrigin()}${OPS_EVENTS_PATH}`, {
          withCredentials: true,
        });
      } catch {
        markDown();
        scheduleRetry();
        return;
      }
      source = next;

      next.addEventListener("connected", () => {
        if (disposed || source !== next) return;
        retryMs = RETRY_MIN_MS;
        setLive(true);
        coordinator?.publishLive(true);
        if (!dropped) return;
        dropped = false;
        reloadActiveOpsQueries();
        coordinator?.publishInvalidate("reconnect", OPS_ORDER_QUERY_PREFIXES);
        coordinator?.publishInvalidate("reconnect", OPS_CUSTOMER_QUERY_PREFIXES);
      });

      next.onmessage = (message: MessageEvent<string>) => {
        if (disposed || source !== next) return;
        const frame = parseOpsSseData(message.data);
        if (!frame) return;
        if (frame.event === "ops.order_changed") {
          queuePrefixes(OPS_ORDER_QUERY_PREFIXES);
          coordinator?.publishInvalidate("ops.order_changed", OPS_ORDER_QUERY_PREFIXES);
          return;
        }
        queuePrefixes(OPS_CUSTOMER_QUERY_PREFIXES);
        coordinator?.publishInvalidate("ops.customer_changed", OPS_CUSTOMER_QUERY_PREFIXES);
      };

      next.addEventListener("reconnect", () => {
        if (disposed || source !== next) return;
        markDown();
        closeSource();
        connect();
      });

      const dropAndRetry = () => {
        if (disposed || source !== next) return;
        markDown();
        closeSource();
        scheduleRetry();
      };

      next.addEventListener("error", dropAndRetry);
      next.onerror = dropAndRetry;
    };

    const startHoldingStream = () => {
      holdingStream = true;
      retryMs = RETRY_MIN_MS;
      connect();
    };

    const stopHoldingStream = (nextLive: boolean) => {
      holdingStream = false;
      closeSource();
      clearRetry();
      dropped = false;
      setLive(nextLive);
    };

    const reconnectIfDead = () => {
      if (disposed || !holdingStream) return;
      if (source && source.readyState === EventSource.OPEN) return;
      clearRetry();
      retryMs = RETRY_MIN_MS;
      connect();
    };

    let coordinator: ReturnType<typeof startOpsEventsCoordinator> = null;
    coordinator = startOpsEventsCoordinator({
      onBecomeLeader: () => {
        if (disposed) return;
        startHoldingStream();
      },
      onBecomeFollower: (nextLive) => {
        if (disposed) return;
        stopHoldingStream(nextLive);
      },
      onLive: (nextLive) => {
        if (disposed || holdingStream) return;
        setLive(nextLive);
      },
      onInvalidate: (reason) => {
        if (disposed || holdingStream) return;
        queueReason(reason);
      },
      onLeaderVisible: () => {
        if (disposed) return;
        reconnectIfDead();
      },
    });

    if (!coordinator) {
      startHoldingStream();
    }

    return () => {
      disposed = true;
      holdingStream = false;
      closeSource();
      clearRetry();
      coordinator?.stop();
      coordinator = null;
      if (debounceTimer !== undefined) window.clearTimeout(debounceTimer);
      pendingPrefixes.clear();
      setLive(false);
    };
  }, [enabled]);

  return live;
}
