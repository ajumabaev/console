"use client";

import {
  OPS_EVENTS_CHANNEL,
  OPS_EVENTS_HEARTBEAT_MS,
  OPS_EVENTS_LEADER_KEY,
  OPS_EVENTS_STALE_MS,
  parseOpsEventsBusMessage,
  parseOpsEventsLeaderLock,
  type OpsEventsBusMessage,
  type OpsEventsInvalidateReason,
  type OpsEventsLeaderLock,
} from "@/lib/ops-api";

export type OpsEventsCoordinatorHandlers = {
  onBecomeLeader: () => void;
  onBecomeFollower: (live: boolean) => void;
  onLive: (live: boolean) => void;
  onInvalidate: (reason: OpsEventsInvalidateReason) => void;
  onLeaderVisible: () => void;
};

export type OpsEventsCoordinator = {
  tabId: string;
  isLeader: () => boolean;
  publishLive: (live: boolean) => void;
  publishInvalidate: (
    reason: OpsEventsInvalidateReason,
    prefixes: readonly string[],
  ) => void;
  stop: () => void;
};

function newTabId(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return cryptoObj.randomUUID();
  }
  return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function lockIsStale(lock: OpsEventsLeaderLock, now: number): boolean {
  return now - lock.ts > OPS_EVENTS_STALE_MS;
}

function tabIsVisible(): boolean {
  return document.visibilityState === "visible";
}

function readLock(): OpsEventsLeaderLock | null {
  return parseOpsEventsLeaderLock(window.localStorage.getItem(OPS_EVENTS_LEADER_KEY));
}

function writeLock(lock: OpsEventsLeaderLock): void {
  window.localStorage.setItem(OPS_EVENTS_LEADER_KEY, JSON.stringify(lock));
}

function clearLockIfOwned(tabId: string): void {
  const current = readLock();
  if (current?.tab_id === tabId) {
    window.localStorage.removeItem(OPS_EVENTS_LEADER_KEY);
  }
}

/** Probe localStorage. Throws mean this tab must use the legacy per-tab SSE path. */
export function canUseOpsEventsLock(): boolean {
  try {
    const probe = `${OPS_EVENTS_LEADER_KEY}:probe`;
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

/**
 * Elect one ops SSE leader per browser profile.
 * Returns null when localStorage is unavailable so the caller can open its own stream.
 */
export function startOpsEventsCoordinator(
  handlers: OpsEventsCoordinatorHandlers,
): OpsEventsCoordinator | null {
  if (typeof window === "undefined" || !canUseOpsEventsLock()) return null;

  const tabId = newTabId();
  let disposed = false;
  let leader = false;
  let live = false;
  let channel: BroadcastChannel | null = null;
  let tickTimer: number | undefined;

  try {
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(OPS_EVENTS_CHANNEL);
    }
  } catch {
    channel = null;
  }

  const post = (message: OpsEventsBusMessage) => {
    if (disposed) return;
    if (channel) {
      try {
        channel.postMessage(message);
        return;
      } catch {
        channel = null;
      }
    }
    try {
      window.localStorage.setItem(
        OPS_EVENTS_CHANNEL,
        JSON.stringify({ ...message, nonce: Date.now() }),
      );
    } catch {
      /* storage fallback is best-effort */
    }
  };

  const becomeFollower = (nextLive: boolean) => {
    const wasLeader = leader;
    leader = false;
    live = nextLive;
    if (wasLeader) handlers.onBecomeFollower(nextLive);
    else handlers.onLive(nextLive);
  };

  const becomeLeader = () => {
    if (leader) return;
    leader = true;
    handlers.onBecomeLeader();
  };

  const announceLeader = () => {
    const current = readLock();
    if (current && current.tab_id !== tabId && !lockIsStale(current, Date.now())) {
      becomeFollower(current.live);
      return;
    }
    const ts = Date.now();
    writeLock({ tab_id: tabId, ts, live });
    post({ type: "leader", tab_id: tabId, ts, live });
  };

  const tryClaim = (): boolean => {
    if (!tabIsVisible()) return false;
    const now = Date.now();
    const current = readLock();
    if (current && current.tab_id !== tabId && !lockIsStale(current, now)) {
      return false;
    }
    writeLock({ tab_id: tabId, ts: now, live });
    const again = readLock();
    return again?.tab_id === tabId;
  };

  const followCurrentLock = () => {
    const current = readLock();
    if (!current || lockIsStale(current, Date.now()) || current.tab_id === tabId) {
      if (tryClaim()) {
        becomeLeader();
        announceLeader();
        return;
      }
    }
    const lock = readLock();
    becomeFollower(Boolean(lock?.live && lock.tab_id !== tabId && !lockIsStale(lock, Date.now())));
  };

  const releaseLeadership = () => {
    if (!leader) return;
    leader = false;
    live = false;
    handlers.onBecomeFollower(false);
    post({ type: "bye", tab_id: tabId });
    try {
      clearLockIfOwned(tabId);
    } catch {
      /* ignore */
    }
  };

  const onBusMessage = (raw: unknown) => {
    if (disposed) return;
    const message = parseOpsEventsBusMessage(raw);
    if (!message || message.tab_id === tabId) return;

    if (message.type === "hello") {
      if (leader) announceLeader();
      return;
    }

    if (message.type === "leader") {
      if (leader && message.tab_id !== tabId) {
        const lock = readLock();
        if (lock && lock.tab_id === tabId && !lockIsStale(lock, Date.now())) return;
        becomeFollower(message.live);
        try {
          clearLockIfOwned(tabId);
        } catch {
          /* ignore */
        }
        return;
      }
      if (!leader) {
        live = message.live;
        handlers.onLive(message.live);
      }
      return;
    }

    if (message.type === "live") {
      if (leader) return;
      live = message.live;
      handlers.onLive(message.live);
      return;
    }

    if (message.type === "invalidate") {
      if (leader) return;
      handlers.onInvalidate(message.reason);
      return;
    }

    if (message.type === "bye") {
      if (leader) return;
      followCurrentLock();
    }
  };

  const onStorage = (event: StorageEvent) => {
    if (disposed) return;
    if (event.key === OPS_EVENTS_LEADER_KEY) {
      const lock = parseOpsEventsLeaderLock(event.newValue);
      if (!lock) {
        if (!leader) followCurrentLock();
        return;
      }
      if (lock.tab_id === tabId) return;
      if (leader) {
        if (!lockIsStale(lock, Date.now())) becomeFollower(lock.live);
        return;
      }
      handlers.onLive(lock.live && !lockIsStale(lock, Date.now()));
      return;
    }
    if (!channel && event.key === OPS_EVENTS_CHANNEL && event.newValue) {
      onBusMessage(event.newValue);
    }
  };

  const onTick = () => {
    if (disposed) return;
    try {
      if (leader) {
        if (!tabIsVisible()) {
          releaseLeadership();
          return;
        }
        const lock = readLock();
        if (lock && lock.tab_id !== tabId && !lockIsStale(lock, Date.now())) {
          becomeFollower(lock.live);
          return;
        }
        announceLeader();
        return;
      }
      const lock = readLock();
      if (!lock || lockIsStale(lock, Date.now())) {
        if (tryClaim()) {
          becomeLeader();
          announceLeader();
        }
        return;
      }
      if (lock.tab_id !== tabId) {
        handlers.onLive(lock.live);
      }
    } catch {
      /* keep the last role if storage fails mid-session */
    }
  };

  const onVisibility = () => {
    if (disposed) return;
    try {
      if (!tabIsVisible()) {
        if (leader) releaseLeadership();
        return;
      }
      if (leader) {
        handlers.onLeaderVisible();
        announceLeader();
        return;
      }
      const lock = readLock();
      if (!lock || lockIsStale(lock, Date.now())) {
        if (tryClaim()) {
          becomeLeader();
          announceLeader();
        }
      } else {
        handlers.onLive(lock.live);
      }
    } catch {
      /* ignore */
    }
  };

  const onPageHide = () => {
    if (disposed) return;
    if (leader) releaseLeadership();
  };

  const onPageShow = () => {
    if (disposed) return;
    post({ type: "hello", tab_id: tabId, ts: Date.now() });
    try {
      followCurrentLock();
    } catch {
      /* ignore */
    }
  };

  if (channel) {
    channel.onmessage = (event: MessageEvent<unknown>) => {
      onBusMessage(event.data);
    };
  }
  window.addEventListener("storage", onStorage);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("pageshow", onPageShow);

  post({ type: "hello", tab_id: tabId, ts: Date.now() });
  try {
    followCurrentLock();
  } catch {
    disposed = true;
    window.removeEventListener("storage", onStorage);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pagehide", onPageHide);
    window.removeEventListener("pageshow", onPageShow);
    if (channel) {
      channel.onmessage = null;
      channel.close();
    }
    return null;
  }

  tickTimer = window.setInterval(onTick, OPS_EVENTS_HEARTBEAT_MS);

  return {
    tabId,
    isLeader: () => leader,
    publishLive: (nextLive: boolean) => {
      if (disposed || !leader) return;
      live = nextLive;
      try {
        announceLeader();
      } catch {
        /* ignore */
      }
      post({ type: "live", tab_id: tabId, live: nextLive });
    },
    publishInvalidate: (reason, prefixes) => {
      if (disposed || !leader) return;
      post({
        type: "invalidate",
        tab_id: tabId,
        reason,
        prefixes: [...prefixes],
      });
    },
    stop: () => {
      if (disposed) return;
      if (tickTimer !== undefined) window.clearInterval(tickTimer);
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      if (leader) {
        leader = false;
        live = false;
        handlers.onBecomeFollower(false);
        post({ type: "bye", tab_id: tabId });
        try {
          clearLockIfOwned(tabId);
        } catch {
          /* ignore */
        }
      }
      disposed = true;
      leader = false;
      live = false;
      if (channel) {
        channel.onmessage = null;
        channel.close();
        channel = null;
      }
    },
  };
}
