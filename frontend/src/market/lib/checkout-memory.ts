/** Remember last checkout recipient across sessions — per account (anon fallback). */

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

function storageKey(accountId: string | null = getActiveAccountId()): string {
  return scopedStorageKey(CHECKOUT_RECIPIENT_BASE, accountId);
}

function legacyScopedKey(accountId: string | null = getActiveAccountId()): string {
  return scopedStorageKey(legacyStorageKey("-checkout-recipient"), accountId);
}

function parseRecipient(raw: string | null): CheckoutRecipientMemory | null {
  if (!raw) return null;
  try {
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

function readRaw(accountId: string | null): string | null {
  if (typeof window === "undefined") return null;
  const key = storageKey(accountId);
  try {
    let raw = localStorage.getItem(key);
    if (!raw) {
      const legacy = legacyScopedKey(accountId);
      raw = localStorage.getItem(legacy);
      if (raw) {
        localStorage.setItem(key, raw);
        localStorage.removeItem(legacy);
      }
    }
    return raw;
  } catch {
    return null;
  }
}

/**
 * Last saved recipient for the active account.
 * Falls back to anon scope when Telegram account scope is not bound yet,
 * then promotes into the account key once available (NikoVella parity).
 */
export function readCheckoutRecipient(): CheckoutRecipientMemory | null {
  if (typeof window === "undefined") return null;
  const accountId = getActiveAccountId();
  const owned = parseRecipient(readRaw(accountId));
  if (owned) return owned;

  // Promote anon → account after login so the next order shows last input.
  if (accountId) {
    const anon = parseRecipient(readRaw(null));
    if (anon) {
      saveCheckoutRecipient(anon);
      try {
        localStorage.removeItem(storageKey(null));
      } catch {
        /* ignore */
      }
      return anon;
    }
  }

  return parseRecipient(readRaw(null));
}

export function saveCheckoutRecipient(row: CheckoutRecipientMemory): void {
  if (typeof window === "undefined") return;
  const first_name = String(row.first_name || "").trim();
  const last_name = String(row.last_name || "").trim();
  const phone = String(row.phone || "").trim();
  if (!first_name && !phone) return;
  try {
    localStorage.setItem(
      storageKey(getActiveAccountId()),
      JSON.stringify({ first_name, last_name, phone }),
    );
  } catch {
    /* ignore quota */
  }
}
