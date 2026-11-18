/** Persist BTS pickup selection across visits (last chosen branch) — per account. */

import { getActiveAccountId, scopedStorageKey } from "@/market/lib/account-local-state";
import { legacyStorageKey } from "@/market/lib/storage-migrate";

export const PICKUP_STORAGE_BASE = "storebox-pickup";
/** @deprecated unscoped — kept for scrub list compatibility */
export const PICKUP_STORAGE_KEY = PICKUP_STORAGE_BASE;

export type PickupSelection = {
  branch_code: string;
  branch_name: string;
  branch_address: string;
  branch_phone?: string;
  city_code: string;
  city_name: string;
  district_code?: string;
  district_name?: string;
  region_code: string;
  region_name: string;
};

function normalize(parsed: Partial<PickupSelection>): PickupSelection | null {
  if (!parsed.branch_code || !parsed.city_code || !parsed.region_code) return null;
  return {
    branch_code: String(parsed.branch_code),
    branch_name: String(parsed.branch_name || ""),
    branch_address: String(parsed.branch_address || ""),
    branch_phone: parsed.branch_phone ? String(parsed.branch_phone) : undefined,
    city_code: String(parsed.city_code),
    city_name: String(parsed.city_name || ""),
    district_code: parsed.district_code ? String(parsed.district_code) : undefined,
    district_name: parsed.district_name ? String(parsed.district_name) : undefined,
    region_code: String(parsed.region_code),
    region_name: String(parsed.region_name || ""),
  };
}

function storageKey(): string | null {
  const accountId = getActiveAccountId();
  if (!accountId) return null;
  return scopedStorageKey(PICKUP_STORAGE_BASE, accountId);
}

function legacyScopedKey(): string | null {
  const accountId = getActiveAccountId();
  if (!accountId) return null;
  return scopedStorageKey(legacyStorageKey("-pickup"), accountId);
}

function readRaw(key: string): string | null {
  return localStorage.getItem(key) || sessionStorage.getItem(key);
}

export function readPickupSelection(): PickupSelection | null {
  if (typeof window === "undefined") return null;
  const key = storageKey();
  if (!key) return null;
  try {
    let raw = readRaw(key);
    if (!raw) {
      const legacy = legacyScopedKey();
      if (legacy) {
        raw = readRaw(legacy);
        if (raw) {
          try {
            localStorage.setItem(key, raw);
            localStorage.removeItem(legacy);
            sessionStorage.removeItem(legacy);
          } catch {
            /* ignore */
          }
        }
      }
    }
    if (!raw) return null;
    const row = normalize(JSON.parse(raw) as Partial<PickupSelection>);
    if (row) {
      try {
        localStorage.setItem(key, JSON.stringify(row));
        sessionStorage.removeItem(key);
      } catch {
        /* ignore */
      }
    }
    return row;
  } catch {
    return null;
  }
}

export function savePickupSelection(selection: PickupSelection): void {
  if (typeof window === "undefined") return;
  const key = storageKey();
  if (!key) return;
  const row = normalize(selection);
  if (!row) return;
  try {
    localStorage.setItem(key, JSON.stringify(row));
    sessionStorage.removeItem(key);
  } catch {
    try {
      sessionStorage.setItem(key, JSON.stringify(row));
    } catch {
      /* ignore */
    }
  }
}

export function clearPickupSelection(): void {
  if (typeof window === "undefined") return;
  const key = storageKey();
  if (key) {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  }
  const legacy = legacyScopedKey();
  if (legacy) {
    localStorage.removeItem(legacy);
    sessionStorage.removeItem(legacy);
  }
  localStorage.removeItem(PICKUP_STORAGE_BASE);
  sessionStorage.removeItem(PICKUP_STORAGE_BASE);
  localStorage.removeItem(legacyStorageKey("-pickup"));
  sessionStorage.removeItem(legacyStorageKey("-pickup"));
}
