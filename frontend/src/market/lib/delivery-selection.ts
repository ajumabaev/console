/** Persist courier delivery address across visits — per account (anon fallback). */

import { getActiveAccountId, scopedStorageKey } from "@/market/lib/account-local-state";
import { legacyStorageKey } from "@/market/lib/storage-migrate";

export const DELIVERY_ADDRESS_BASE = "storebox-delivery-address";

export type DeliveryAddressSelection = {
  label: string;
  line1: string;
  city: string;
  lat: number;
  lng: number;
  uri?: string;
  apartment?: string;
  entrance?: string;
  floor?: string;
  intercom?: string;
  courier_comment?: string;
};

const DETAIL_LIMITS = {
  apartment: 32,
  entrance: 16,
  floor: 16,
  intercom: 24,
  courier_comment: 280,
} as const;

function trimDetail(value: unknown, max: number): string | undefined {
  const s = String(value ?? "").trim();
  if (!s) return undefined;
  return s.slice(0, max);
}

function normalize(parsed: Partial<DeliveryAddressSelection>): DeliveryAddressSelection | null {
  const label = String(parsed.label || parsed.line1 || "").trim();
  const line1 = String(parsed.line1 || parsed.label || "").trim();
  const lat = Number(parsed.lat);
  const lng = Number(parsed.lng);
  if (!line1 || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {
    label: label || line1,
    line1,
    city: String(parsed.city || "").trim(),
    lat,
    lng,
    uri: parsed.uri ? String(parsed.uri) : undefined,
    apartment: trimDetail(parsed.apartment, DETAIL_LIMITS.apartment),
    entrance: trimDetail(parsed.entrance, DETAIL_LIMITS.entrance),
    floor: trimDetail(parsed.floor, DETAIL_LIMITS.floor),
    intercom: trimDetail(parsed.intercom, DETAIL_LIMITS.intercom),
    courier_comment: trimDetail(parsed.courier_comment, DETAIL_LIMITS.courier_comment),
  };
}

/** Short suffix for checkout summary — apartment, entrance, floor. */
export function formatDeliveryDetailsShort(row: DeliveryAddressSelection | null): string {
  if (!row) return "";
  const parts = [row.apartment, row.entrance, row.floor, row.intercom]
    .map((p) => (p || "").trim())
    .filter(Boolean);
  return parts.join(", ");
}

function storageKey(accountId: string | null = getActiveAccountId()): string {
  return scopedStorageKey(DELIVERY_ADDRESS_BASE, accountId);
}

function legacyScopedKey(accountId: string | null = getActiveAccountId()): string {
  return scopedStorageKey(legacyStorageKey("-delivery-address"), accountId);
}

function readRaw(accountId: string | null): string | null {
  if (typeof window === "undefined") return null;
  const key = storageKey(accountId);
  try {
    let raw = localStorage.getItem(key) || sessionStorage.getItem(key);
    if (!raw) {
      const legacy = legacyScopedKey(accountId);
      raw = localStorage.getItem(legacy) || sessionStorage.getItem(legacy);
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
    return raw;
  } catch {
    return null;
  }
}

export function readDeliveryAddress(): DeliveryAddressSelection | null {
  if (typeof window === "undefined") return null;
  const accountId = getActiveAccountId();
  try {
    const owned = normalize(JSON.parse(readRaw(accountId) || "null") as Partial<DeliveryAddressSelection>);
    if (owned) return owned;
    if (accountId) {
      const anon = normalize(JSON.parse(readRaw(null) || "null") as Partial<DeliveryAddressSelection>);
      if (anon) {
        saveDeliveryAddress(anon);
        try {
          localStorage.removeItem(storageKey(null));
          sessionStorage.removeItem(storageKey(null));
        } catch {
          /* ignore */
        }
        return anon;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function saveDeliveryAddress(selection: DeliveryAddressSelection): void {
  if (typeof window === "undefined") return;
  const row = normalize(selection);
  if (!row) return;
  const key = storageKey();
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

export function clearDeliveryAddress(): void {
  if (typeof window === "undefined") return;
  const key = storageKey();
  localStorage.removeItem(key);
  sessionStorage.removeItem(key);
  const legacy = legacyScopedKey();
  localStorage.removeItem(legacy);
  sessionStorage.removeItem(legacy);
  localStorage.removeItem(DELIVERY_ADDRESS_BASE);
  sessionStorage.removeItem(DELIVERY_ADDRESS_BASE);
}
