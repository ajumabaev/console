"use client";

type AnalyticsEvent = {
  type: string;
  path?: string;
  meta?: Record<string, string | number | boolean>;
};

const QUEUE_KEY = "storebox-pulse-q";
const GUEST_KEY = "storebox-pulse-guest";
const SESSION_KEY = "storebox-pulse-session";

function guestId(): string {
  if (typeof window === "undefined") return "";
  try {
    let id = window.localStorage.getItem(GUEST_KEY) || "";
    if (!id) {
      id = crypto.randomUUID();
      window.localStorage.setItem(GUEST_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}

function sessionId(): string {
  if (typeof window === "undefined") return "";
  try {
    let id = window.sessionStorage.getItem(SESSION_KEY) || "";
    if (!id) {
      id = crypto.randomUUID().replace(/-/g, "").slice(0, 32);
      window.sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}

function readQueue(): AnalyticsEvent[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueue(events: AnalyticsEvent[]) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(QUEUE_KEY, JSON.stringify(events.slice(-40)));
  } catch {
    // ignore
  }
}

function payloadBody(events: AnalyticsEvent[]) {
  return JSON.stringify({
    guest_id: guestId(),
    session_id: sessionId(),
    events,
  });
}

export function enqueueAnalytics(event: AnalyticsEvent) {
  const next = [...readQueue(), event];
  writeQueue(next);
  if (next.length >= 6) void flushAnalytics();
}

export async function flushAnalytics() {
  if (typeof window === "undefined") return;
  const events = readQueue();
  if (!events.length) return;
  writeQueue([]);
  const body = payloadBody(events);
  try {
    // Prefer sendBeacon on unload-ish flushes; fetch otherwise.
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function" && document.visibilityState === "hidden") {
      const blob = new Blob([body], { type: "application/json" });
      const ok = navigator.sendBeacon("/api/pulse/events", blob);
      if (!ok) writeQueue([...events, ...readQueue()].slice(-40));
      return;
    }
    const res = await fetch("/api/pulse/events", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      credentials: "same-origin",
      body,
      keepalive: true,
    });
    if (!res.ok) {
      writeQueue([...events, ...readQueue()].slice(-40));
    }
  } catch {
    writeQueue([...events, ...readQueue()].slice(-40));
  }
}

export function trackPageView(path: string) {
  enqueueAnalytics({ type: "page_view", path });
  void flushAnalytics();
}

export function trackProductView(slug: string, path: string) {
  enqueueAnalytics({ type: "product_view", path, meta: { slug } });
}

export function trackAddToCart(slug: string) {
  enqueueAnalytics({ type: "add_to_cart", meta: { slug } });
  void flushAnalytics();
}

export function startAnalyticsHeartbeat() {
  if (typeof window === "undefined") return () => {};

  // One session_start per tab session.
  const startedKey = "storebox-pulse-started";
  try {
    if (!window.sessionStorage.getItem(startedKey)) {
      window.sessionStorage.setItem(startedKey, "1");
      enqueueAnalytics({ type: "session_start", path: window.location.pathname });
      void flushAnalytics();
    }
  } catch {
    // ignore
  }

  const beat = () => {
    if (document.visibilityState === "hidden") return;
    enqueueAnalytics({ type: "heartbeat", path: window.location.pathname });
    void flushAnalytics();
  };
  const id = window.setInterval(beat, 60_000);

  const onLeave = () => {
    enqueueAnalytics({ type: "page_leave", path: window.location.pathname });
    const events = readQueue();
    writeQueue([]);
    if (!events.length) return;
    const body = payloadBody(events);
    try {
      if (typeof navigator.sendBeacon === "function") {
        navigator.sendBeacon("/api/pulse/events", new Blob([body], { type: "application/json" }));
      } else {
        void fetch("/api/pulse/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body,
          keepalive: true,
        });
      }
    } catch {
      // ignore
    }
  };

  window.addEventListener("pagehide", onLeave);

  return () => {
    window.clearInterval(id);
    window.removeEventListener("pagehide", onLeave);
  };
}
