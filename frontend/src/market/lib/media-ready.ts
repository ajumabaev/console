/**
 * Session URLs that already decoded (StarPay parity).
 * Keyed by stable store object id so thumb/card/PDP variants share readiness.
 */

import { storeMediaObjectKey } from "@/lib/store-media-url";

const readyKeys = new Set<string>();
const STORAGE_KEY = "storebox:media-ready:v1";
const STORAGE_CAP = 240;

function hydrateFromStorage(): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const list = JSON.parse(raw) as string[];
    if (!Array.isArray(list)) return;
    for (const key of list) {
      if (typeof key === "string" && key) readyKeys.add(key);
    }
  } catch {
    /* ignore corrupt storage */
  }
}

function persistToStorage(): void {
  if (typeof window === "undefined") return;
  try {
    const list = [...readyKeys].slice(-STORAGE_CAP);
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* quota / private mode */
  }
}

hydrateFromStorage();

/** Normalize to a stable key: /media path, CDN library object, or inner /_next/image url. */
export function mediaReadyKey(src: string | null | undefined): string | null {
  const objectKey = storeMediaObjectKey(src);
  if (objectKey) return objectKey;
  const raw = (src || "").trim();
  if (!raw) return null;
  if (raw.startsWith("/media")) return raw.split("?")[0] || raw;
  try {
    const url = new URL(raw, typeof window !== "undefined" ? window.location.origin : "http://local");
    if (url.pathname.startsWith("/_next/image")) {
      const inner = url.searchParams.get("url");
      if (inner) return mediaReadyKey(decodeURIComponent(inner));
    }
    if (url.pathname.startsWith("/media")) return url.pathname;
    return `${url.origin}${url.pathname}`;
  } catch {
    return raw.split("?")[0] || raw;
  }
}

export function markMediaReady(src: string | null | undefined): void {
  const key = mediaReadyKey(src);
  if (!key) return;
  readyKeys.add(key);
  persistToStorage();
}

export function isMediaReady(src: string | null | undefined): boolean {
  const key = mediaReadyKey(src);
  return Boolean(key && readyKeys.has(key));
}
