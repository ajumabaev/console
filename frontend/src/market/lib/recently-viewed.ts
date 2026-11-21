/** Recently viewed product slugs — scoped per Telegram account. */

import { getActiveAccountId, scopedStorageKey } from "@/market/lib/account-local-state";
import { legacyStorageKey, migrateStorageValue } from "@/market/lib/storage-migrate";

const STORAGE_BASE = "storebox-recently-viewed";
const MAX_ITEMS = 12;

function storageKey(accountId: string | null = getActiveAccountId()): string {
  return scopedStorageKey(STORAGE_BASE, accountId);
}

function readRaw(accountId: string | null): string | null {
  if (typeof window === "undefined") return null;
  try {
    const key = storageKey(accountId);
    let raw = window.localStorage.getItem(key);
    if (!raw) {
      const legacyScoped = scopedStorageKey(legacyStorageKey("-recently-viewed"), accountId);
      raw = window.localStorage.getItem(legacyScoped);
      if (raw) {
        window.localStorage.setItem(key, raw);
        window.localStorage.removeItem(legacyScoped);
      }
    }
    // One-time promote of the old unscoped list into the active account bucket.
    if (!raw && accountId) {
      raw =
        migrateStorageValue(window.localStorage, STORAGE_BASE, "-recently-viewed") || null;
      if (raw) {
        window.localStorage.setItem(key, raw);
        window.localStorage.removeItem(STORAGE_BASE);
        window.localStorage.removeItem(legacyStorageKey("-recently-viewed"));
      }
    }
    return raw;
  } catch {
    return null;
  }
}

export function readViewedSlugs(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = readRaw(getActiveAccountId()) || "[]";
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is string => typeof value === "string" && value.trim().length > 0);
  } catch {
    return [];
  }
}

export function rememberViewedSlug(slug: string) {
  if (typeof window === "undefined") return;
  const next = slug.trim();
  if (!next) return;
  try {
    const key = storageKey();
    const slugs = [next, ...readViewedSlugs().filter((item) => item !== next)].slice(0, MAX_ITEMS);
    window.localStorage.setItem(key, JSON.stringify(slugs));
  } catch {
    /* private mode */
  }
}
