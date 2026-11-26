/**
 * Session URLs that already decoded (StarPay parity).
 * Keyed by stable store object id so thumb/card/PDP variants share readiness.
 * Persisted in sessionStorage; React reads it via `useMediaReady` so SSR/hydration
 * always sees "not ready" and the client upgrades right after.
 */

import { useSyncExternalStore } from "react";

import { storeMediaObjectKey } from "@/lib/store-media-url";

const readyKeys = new Set<string>();
const listeners = new Set<() => void>();
const STORAGE_KEY = "storebox:media-ready:v1";
const STORAGE_CAP = 240;
let hydrated = false;
let persistTimer = 0;

function hydrateFromStorage(): void {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const list = JSON.parse(raw) as unknown;
    if (!Array.isArray(list)) return;
    for (const key of list) {
      if (typeof key === "string" && key) readyKeys.add(key);
    }
  } catch {
    /* ignore corrupt storage */
  }
}

function schedulePersist(): void {
  if (typeof window === "undefined" || persistTimer) return;
  persistTimer = window.setTimeout(() => {
    persistTimer = 0;
    try {
      const list = [...readyKeys].slice(-STORAGE_CAP);
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      /* quota / private mode */
    }
  }, 250);
}

/** Normalize to a stable key: /media path, CDN library object, or inner /_next/image url. */
export function mediaReadyKey(src: string | null | undefined): string | null {
  const raw = (src || "").trim();
  if (!raw) return null;
  try {
    const url = new URL(raw, "http://local");
    if (url.pathname.startsWith("/_next/image")) {
      const inner = url.searchParams.get("url");
      if (inner) return mediaReadyKey(decodeURIComponent(inner));
    }
  } catch {
    /* fall through */
  }
  return storeMediaObjectKey(raw) || raw.split("?")[0] || raw;
}

export function markMediaReady(src: string | null | undefined): void {
  const key = mediaReadyKey(src);
  if (!key) return;
  hydrateFromStorage();
  if (readyKeys.has(key)) return;
  readyKeys.add(key);
  schedulePersist();
  for (const listener of listeners) listener();
}

export function isMediaReady(src: string | null | undefined): boolean {
  const key = mediaReadyKey(src);
  if (!key) return false;
  hydrateFromStorage();
  return readyKeys.has(key);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Hydration-safe readiness (server snapshot is always false). */
export function useMediaReady(src: string | null | undefined): boolean {
  return useSyncExternalStore(
    subscribe,
    () => isMediaReady(src),
    () => false,
  );
}