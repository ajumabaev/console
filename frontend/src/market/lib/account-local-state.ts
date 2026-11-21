/** Account-scoped client state — prevents PII leak across Telegram accounts on one device. */

import { invalidateQueryCache } from "@/market/lib/query-cache";

import { legacyStorageKey } from "@/market/lib/storage-migrate";

const LEGACY_KEYS = [
  "storebox-cart-cache",
  "storebox-pickup",
  "storebox-checkout-recipient",
  "storebox-delivery-address",
  "storebox-recently-viewed",
  legacyStorageKey("-cart-cache"),
  legacyStorageKey("-pickup"),
  legacyStorageKey("-checkout-recipient"),
  legacyStorageKey("-delivery-address"),
  legacyStorageKey("-recently-viewed"),
] as const;

let activeAccountId: string | null = null;
const listeners = new Set<(accountId: string | null) => void>();

export function getActiveAccountId(): string | null {
  return activeAccountId;
}

export function subscribeAccountScope(listener: (accountId: string | null) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify(accountId: string | null) {
  for (const listener of listeners) {
    try {
      listener(accountId);
    } catch {
      /* ignore */
    }
  }
}

/** Stable scope for storage / query keys. Prefer numeric user id. */
export function accountScopeId(user: { id?: number | null; telegram_id?: number | null } | null): string | null {
  if (!user) return null;
  if (user.id != null && Number.isFinite(Number(user.id))) return String(user.id);
  if (user.telegram_id != null && Number.isFinite(Number(user.telegram_id))) {
    return `tg:${user.telegram_id}`;
  }
  return null;
}

export function scopedStorageKey(base: string, accountId: string | null = activeAccountId): string {
  return accountId ? `${base}:u${accountId}` : `${base}:anon`;
}

function removeStorageKey(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/** Drop legacy unscoped keys that used to be shared across accounts. */
function scrubLegacyUnscopedStorage() {
  for (const base of LEGACY_KEYS) {
    removeStorageKey(base);
  }
}

let clearPagedMemory: ((prefix?: string) => void) | null = null;

/** Wired from use-infinite-paged-query to clear its module Map. */
export function registerPagedQueryMemoryClear(fn: (prefix?: string) => void) {
  clearPagedMemory = fn;
}

function invalidatePersonalQueryCaches() {
  invalidateQueryCache("orders:");
  invalidateQueryCache("me:channel-subscription");
  clearPagedMemory?.("orders:");
}

/** Drop cached order lists so a freshly placed order shows up immediately. */
export function invalidateOrdersCaches() {
  invalidateQueryCache("orders:");
  clearPagedMemory?.("orders:");
}

/**
 * Call whenever the signed-in account changes (including logout → null).
 * Clears in-memory personal query caches so the next account cannot see prior orders/cart snapshots.
 * Per-account storage keys are left intact — only the active scope pointer changes.
 */
export function setActiveAccountId(next: string | null): { changed: boolean } {
  if (activeAccountId === next) return { changed: false };
  activeAccountId = next;
  invalidatePersonalQueryCaches();
  scrubLegacyUnscopedStorage();
  notify(next);
  return { changed: true };
}

/** @deprecated use setActiveAccountId */
export function bindAccountId(next: string | null): void {
  setActiveAccountId(next);
}
