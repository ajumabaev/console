/** Remember last checkout recipient across sessions — per account. */

import { getActiveAccountId, scopedStorageKey } from "@/market/lib/account-local-state";
import { legacyStorageKey } from "@/market/lib/storage-migrate";

export const CHECKOUT_RECIPIENT_BASE = "storebox-checkout-recipient";
/** @deprecated unscoped */
export const CHECKOUT_RECIPIENT_KEY = CHECKOUT_RECIPIENT_BASE;

export type CheckoutRecipientMemory = {
  first_name: string;
  last_name: string;
  phone: string;
};

function storageKey(): string | null {
  const accountId = getActiveAccountId();
  if (!accountId) return null;
  return scopedStorageKey(CHECKOUT_RECIPIENT_BASE, accountId);
}

function legacyScopedKey(): string | null {
  const accountId = getActiveAccountId();
  if (!accountId) return null;
  return scopedStorageKey(legacyStorageKey("-checkout-recipient"), accountId);
}

export function readCheckoutRecipient(): CheckoutRecipientMemory | null {
  if (typeof window === "undefined") return null;
  const key = storageKey();
  if (!key) return null;
  try {
    let raw = localStorage.getItem(key);
    if (!raw) {
      const legacy = legacyScopedKey();
      if (legacy) {
        raw = localStorage.getItem(legacy);
        if (raw) {
          localStorage.setItem(key, raw);
          localStorage.removeItem(legacy);
        }
      }
    }
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CheckoutRecipientMemory>;
    const first_name = String(parsed.first_name || "").trim();
    const last_name = String(parsed.last_name || "").trim();
    const phone = String(parsed.phone || "").trim();
    if (!first_name && !phone) return null;
    return { first_name, last_name, phone };
  } catch {
    return null;
  }
}

export function saveCheckoutRecipient(row: CheckoutRecipientMemory): void {
  if (typeof window === "undefined") return;
  const key = storageKey();
  if (!key) return;
  const first_name = String(row.first_name || "").trim();
  const last_name = String(row.last_name || "").trim();
  const phone = String(row.phone || "").trim();
  if (!first_name && !phone) return;
  try {
    localStorage.setItem(key, JSON.stringify({ first_name, last_name, phone }));
  } catch {
    /* ignore quota */
  }
}
