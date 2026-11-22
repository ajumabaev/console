"use client";

import { browserApiPath } from "@/market/lib/api-path";
import { getTelegramInitData } from "@/market/lib/telegram-webapp";

type AnalyticsEvent = {
  type: string;
  path?: string;
  at?: string;
  product_slug?: string;
  category_slug?: string;
  quantity?: number;
  meta?: Record<string, string | number | boolean>;
};

const QUEUE_KEY = "storebox-pulse-q";
const GUEST_KEY = "storebox-pulse-guest";
const SESSION_KEY = "storebox-pulse-session";
const CART_DEBOUNCE_MS = 1200;
const VIEW_DEBOUNCE_MS = 900;
const FLUSH_SIZE = 8;

type PendingCart = {
  slug: string;
  quantity: number;
  path?: string;
  timer: ReturnType<typeof setTimeout> | null;
};

type PendingView = {
  type: "product_view" | "category_view";
  slug: string;
  path?: string;
  timer: ReturnType<typeof setTimeout> | null;
};

const pendingCart = new Map<string, PendingCart>();
const pendingViews = new Map<string, PendingView>();

function nowIso(): string {
  return new Date().toISOString();
}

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

function eventsUrl(): string {
  // Must be `/api/…` — relative `/public/…` resolves under `/ru/…` and 404s.
  return browserApiPath("/activity/events");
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
    /* ignore */
  }
}

function payloadBody(events: AnalyticsEvent[]) {
  const telegramInitData = getTelegramInitData();
  return JSON.stringify({
    client_session_id: sessionId(),
    guest_id: guestId(),
    ...(telegramInitData ? { telegram_init_data: telegramInitData } : {}),
    events: events.map((event) => ({
      type: event.type,
      at: event.at ?? nowIso(),
      product_slug: event.product_slug ?? (typeof event.meta?.slug === "string" ? event.meta.slug : undefined),
      category_slug:
        event.category_slug ??
        (typeof event.meta?.category_slug === "string"
          ? event.meta.category_slug
          : undefined),
      quantity:
        event.quantity ??
        (typeof event.meta?.quantity === "number" ? event.meta.quantity : undefined),
    })),
  });
}

export function enqueueAnalytics(event: AnalyticsEvent) {
  const next = [...readQueue(), { ...event, at: event.at ?? nowIso() }];
  writeQueue(next);
  if (next.length >= FLUSH_SIZE) void flushAnalytics();
}

export async function flushAnalytics() {
  if (typeof window === "undefined") return;
  flushPendingCartsImmediate();
  flushPendingViewsImmediate();
  const events = readQueue();
  if (!events.length) return;
  writeQueue([]);
  const body = payloadBody(events);
  const url = eventsUrl();
  try {
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.sendBeacon === "function" &&
      document.visibilityState === "hidden"
    ) {
      const ok = navigator.sendBeacon(
        url,
        new Blob([body], { type: "application/json" }),
      );
      if (!ok) writeQueue([...events, ...readQueue()].slice(-40));
      return;
    }
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    const initData = getTelegramInitData();
    if (initData) headers["X-Telegram-Init-Data"] = initData;
    const res = await fetch(url, {
      method: "POST",
      headers,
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

function flushPendingCartsImmediate() {
  for (const [key, pending] of pendingCart) {
    if (pending.timer) clearTimeout(pending.timer);
    enqueueAnalytics({
      type: "add_to_cart",
      product_slug: pending.slug,
      quantity: pending.quantity,
      path: pending.path,
      meta: { slug: pending.slug, quantity: pending.quantity },
    });
    pendingCart.delete(key);
  }
}

function flushPendingViewsImmediate() {
  for (const [key, pending] of pendingViews) {
    if (pending.timer) clearTimeout(pending.timer);
    if (pending.type === "product_view") {
      enqueueAnalytics({
        type: "product_view",
        product_slug: pending.slug,
        path: pending.path,
        meta: { slug: pending.slug },
      });
    } else {
      enqueueAnalytics({
        type: "category_view",
        category_slug: pending.slug,
        path: pending.path,
        meta: { category_slug: pending.slug },
      });
    }
    pendingViews.delete(key);
  }
}

export function trackPageView(path: string) {
  enqueueAnalytics({ type: "page_view", path });
  void flushAnalytics();
}

/** Debounced product view — last view in window wins. */
export function trackProductView(slug: string, path: string) {
  const key = `product:${slug}`;
  const existing = pendingViews.get(key);
  if (existing?.timer) clearTimeout(existing.timer);
  const entry: PendingView = {
    type: "product_view",
    slug,
    path,
    timer: null,
  };
  entry.timer = setTimeout(() => {
    pendingViews.delete(key);
    enqueueAnalytics({
      type: "product_view",
      product_slug: slug,
      path,
      meta: { slug },
    });
  }, VIEW_DEBOUNCE_MS);
  pendingViews.set(key, entry);
}

/** Cancel a pending cart event (user removed the line before debounce fired). */
export function cancelPendingCartTrack(slug: string) {
  const key = `cart:${slug}`;
  const existing = pendingCart.get(key);
  if (!existing) return;
  if (existing.timer) clearTimeout(existing.timer);
  pendingCart.delete(key);
}

/**
 * Debounced cart intent — absolute qty after idle.
 * Toast stays immediate in UI; DB write waits so quick remove/change does not spam.
 * Pass quantity <= 0 to cancel a pending track for this product.
 */
export function trackAddToCart(slug: string, quantity = 1) {
  const qty = Math.floor(quantity) || 0;
  if (qty <= 0) {
    cancelPendingCartTrack(slug);
    return;
  }
  const key = `cart:${slug}`;
  const existing = pendingCart.get(key);
  if (existing?.timer) clearTimeout(existing.timer);
  const entry: PendingCart = {
    slug,
    quantity: qty,
    path: typeof window !== "undefined" ? window.location.pathname : undefined,
    timer: null,
  };
  entry.timer = setTimeout(() => {
    pendingCart.delete(key);
    enqueueAnalytics({
      type: "add_to_cart",
      product_slug: slug,
      quantity: qty,
      path: entry.path,
      meta: { slug, quantity: qty },
    });
    void flushAnalytics();
  }, CART_DEBOUNCE_MS);
  pendingCart.set(key, entry);
}

export function trackCategoryView(slug: string, path?: string) {
  const key = `category:${slug}`;
  const existing = pendingViews.get(key);
  if (existing?.timer) clearTimeout(existing.timer);
  const entry: PendingView = {
    type: "category_view",
    slug,
    path,
    timer: null,
  };
  entry.timer = setTimeout(() => {
    pendingViews.delete(key);
    enqueueAnalytics({
      type: "category_view",
      category_slug: slug,
      path,
      meta: { category_slug: slug },
    });
  }, VIEW_DEBOUNCE_MS);
  pendingViews.set(key, entry);
}

export function startAnalyticsHeartbeat() {
  if (typeof window === "undefined") return () => {};

  const startedKey = "storebox-pulse-started";
  try {
    if (!window.sessionStorage.getItem(startedKey)) {
      window.sessionStorage.setItem(startedKey, "1");
      enqueueAnalytics({
        type: "session_start",
        path: window.location.pathname,
      });
      void flushAnalytics();
    }
  } catch {
    /* ignore */
  }

  const beat = () => {
    if (document.visibilityState === "hidden") return;
    enqueueAnalytics({ type: "session_ping", path: window.location.pathname });
    void flushAnalytics();
  };
  const id = window.setInterval(beat, 60_000);

  const onLeave = () => {
    flushPendingCartsImmediate();
    flushPendingViewsImmediate();
    enqueueAnalytics({ type: "session_end", path: window.location.pathname });
    const events = readQueue();
    writeQueue([]);
    if (!events.length) return;
    const body = payloadBody(events);
    try {
      if (typeof navigator.sendBeacon === "function") {
        navigator.sendBeacon(
          eventsUrl(),
          new Blob([body], { type: "application/json" }),
        );
      } else {
        void fetch(eventsUrl(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body,
          keepalive: true,
        });
      }
    } catch {
      /* ignore */
    }
  };

  window.addEventListener("pagehide", onLeave);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") onLeave();
  });

  return () => {
    window.clearInterval(id);
    window.removeEventListener("pagehide", onLeave);
  };
}
