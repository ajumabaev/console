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
  parseOpsSseData,
} from "@/lib/ops-api";
import { isOpsMockClient } from "@/lib/ops-mock";
import { reloadQueryCache } from "@/lib/query-cache";

const RETRY_MIN_MS = 1_000;
const RETRY_MAX_MS = 30_000;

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
 * One EventSource for the ops shell. Returns whether the stream is live.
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

    const closeSource = () => {
      if (!source) return;
      const current = source;
      source = null;
      current.close();
    };

    const scheduleRetry = () => {
      if (disposed || retryTimer !== undefined) return;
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
    };

    const connect = () => {
      if (disposed) return;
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
        if (!dropped) return;
        dropped = false;
        reloadActiveOpsQueries();
      });

      next.onmessage = (message: MessageEvent<string>) => {
        if (disposed || source !== next) return;
        const frame = parseOpsSseData(message.data);
        if (!frame) return;
        if (frame.event === "ops.order_changed") {
          reloadPrefixes(OPS_ORDER_QUERY_PREFIXES);
          return;
        }
        reloadPrefixes(OPS_CUSTOMER_QUERY_PREFIXES);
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

    connect();

    return () => {
      disposed = true;
      closeSource();
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      setLive(false);
    };
  }, [enabled]);

  return live;
}
