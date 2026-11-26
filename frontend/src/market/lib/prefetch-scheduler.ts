import { isEmbeddedMobileWebView, isStorefrontPrefetchEnabled } from "@/market/lib/mobile-webview";

/**
 * One shared RSC prefetch queue for the storefront.
 *
 * - Starts on idle (never competes with first paint).
 * - Priority: intent (tap/hover) > bottom tabs > top categories > visible product cards.
 * - Concurrency 1 inside embedded WebViews (Telegram Android OOMs on parallel flights), 3 in browsers.
 * - Intent runs immediately; everything else waits its turn.
 * - `NEXT_PUBLIC_STOREFRONT_PREFETCH=0` turns the whole thing off.
 */
export type PrefetchPriority = "intent" | "tab" | "category" | "card";

const ORDER: PrefetchPriority[] = ["intent", "tab", "category", "card"];

type Task = { href: string; run: () => void };

const queues: Record<PrefetchPriority, Task[]> = {
  intent: [],
  tab: [],
  category: [],
  card: [],
};

/** href → last started at (ms). Router cache lives ~10 min; re-warm after half of that. */
const startedAt = new Map<string, number>();
const REWARM_AFTER_MS = 5 * 60_000;
const MAX_STARTED_KEYS = 200;
const MAX_QUEUED_CARDS = 12;

const HOLD_MS_EMBEDDED = 700;
const HOLD_MS_BROWSER = 160;

let inFlight = 0;
let pumpTimer = 0;
let idleHandle = 0;

function concurrency(): number {
  return isEmbeddedMobileWebView() ? 1 : 3;
}

function holdMs(): number {
  return isEmbeddedMobileWebView() ? HOLD_MS_EMBEDDED : HOLD_MS_BROWSER;
}

function lightNetwork(): boolean {
  if (typeof navigator === "undefined") return false;
  const conn = (
    navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
  ).connection;
  if (!conn) return false;
  return Boolean(conn.saveData) || /(^|-)2g$/.test(conn.effectiveType || "");
}

/** Priorities allowed in the current environment. */
function allowed(priority: PrefetchPriority): boolean {
  if (!isStorefrontPrefetchEnabled()) return false;
  if (priority === "intent" || priority === "tab") return true;
  if (lightNetwork()) return false;
  // Embedded WebView: never bulk-prefetch categories/cards — only tabs + the tapped target.
  if (isEmbeddedMobileWebView()) return false;
  return true;
}

function recentlyStarted(href: string): boolean {
  const at = startedAt.get(href);
  return at !== undefined && Date.now() - at < REWARM_AFTER_MS;
}

function markStarted(href: string): void {
  startedAt.set(href, Date.now());
  if (startedAt.size > MAX_STARTED_KEYS) {
    const first = startedAt.keys().next().value;
    if (first !== undefined) startedAt.delete(first);
  }
}

function takeNext(): Task | null {
  for (const priority of ORDER) {
    const queue = queues[priority];
    // Cards: newest visible first (the user scrolled there just now).
    const task = priority === "card" ? queue.pop() : queue.shift();
    if (task) return task;
  }
  return null;
}

function runTask(task: Task): void {
  if (recentlyStarted(task.href)) return;
  markStarted(task.href);
  try {
    task.run();
  } catch {
    startedAt.delete(task.href);
  }
}

function pump(): void {
  pumpTimer = 0;
  idleHandle = 0;
  if (typeof document !== "undefined" && document.hidden) {
    pumpTimer = window.setTimeout(pump, 2000);
    return;
  }
  while (inFlight < concurrency()) {
    const task = takeNext();
    if (!task) return;
    if (recentlyStarted(task.href)) continue;
    inFlight += 1;
    runTask(task);
    window.setTimeout(() => {
      inFlight = Math.max(0, inFlight - 1);
      schedulePump();
    }, holdMs());
  }
}

function schedulePump(): void {
  if (typeof window === "undefined") return;
  if (pumpTimer || idleHandle) return;
  if (window.requestIdleCallback) {
    idleHandle = window.requestIdleCallback(pump, { timeout: 1500 });
  } else {
    pumpTimer = window.setTimeout(pump, 60);
  }
}

/**
 * Queue an RSC prefetch. `run` should call `router.prefetch(href)`.
 * Duplicate hrefs inside the re-warm window are dropped.
 */
export function schedulePrefetch(href: string, run: () => void, priority: PrefetchPriority): void {
  if (typeof window === "undefined") return;
  if (!href || !allowed(priority)) return;
  if (recentlyStarted(href)) return;

  if (priority === "intent") {
    runTask({ href, run });
    return;
  }

  const queue = queues[priority];
  if (queue.some((task) => task.href === href)) return;
  queue.push({ href, run });
  if (priority === "card" && queue.length > MAX_QUEUED_CARDS) queue.shift();
  schedulePump();
}

/** Convenience wrapper around a Next router. */
export function schedulePrefetchWith(
  router: { prefetch: (href: string) => void },
  href: string,
  priority: PrefetchPriority,
): void {
  schedulePrefetch(href, () => router.prefetch(href), priority);
}
