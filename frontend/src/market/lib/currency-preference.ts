/**
 * Shop display currency is UZS-only (catalog stays USD; FX converts for display).
 */

import { isKnownCurrency, type AppCurrencyId } from "@/market/lib/preferences";
import { migrateStorageValue } from "@/market/lib/storage-migrate";

const STORAGE_KEY = "storebox-currency";
const DISPLAY_CURRENCY: AppCurrencyId = "UZS";

export function readStoredCurrency(): AppCurrencyId | null {
  if (typeof window === "undefined") return null;
  const stored = migrateStorageValue(window.localStorage, STORAGE_KEY, "-currency");
  return isKnownCurrency(stored) ? (stored.toUpperCase() as AppCurrencyId) : null;
}

export function writeStoredCurrency(_next?: string): void {
  if (typeof window === "undefined") return;
  // Always persist UZS — ignore USD/EUR preferences.
  window.localStorage.setItem(STORAGE_KEY, DISPLAY_CURRENCY);
}

/** Resolve shopper display currency (always UZS). */
export function resolveDisplayCurrency(
  _preferred?: string | null,
  _defaultCurrency = "UZS",
): AppCurrencyId {
  return DISPLAY_CURRENCY;
}
