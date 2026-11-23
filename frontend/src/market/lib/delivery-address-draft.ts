/** Session draft between map picker and address details form. */

import type { DeliveryAddressSelection } from "@/market/lib/delivery-selection";

export type DeliveryAddressDraft = DeliveryAddressSelection;

const KEY = "storebox:delivery-address-draft";

export function saveDeliveryAddressDraft(draft: DeliveryAddressDraft): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    /* ignore */
  }
}

export function peekDeliveryAddressDraft(): DeliveryAddressDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DeliveryAddressDraft>;
    const line1 = String(parsed.line1 || parsed.label || "").trim();
    const lat = Number(parsed.lat);
    const lng = Number(parsed.lng);
    if (!line1 || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return {
      label: String(parsed.label || line1).trim(),
      line1,
      city: String(parsed.city || "").trim(),
      lat,
      lng,
      uri: parsed.uri ? String(parsed.uri) : undefined,
      apartment: parsed.apartment ? String(parsed.apartment) : undefined,
      entrance: parsed.entrance ? String(parsed.entrance) : undefined,
      floor: parsed.floor ? String(parsed.floor) : undefined,
      intercom: parsed.intercom ? String(parsed.intercom) : undefined,
      courier_comment: parsed.courier_comment ? String(parsed.courier_comment) : undefined,
    };
  } catch {
    return null;
  }
}

export function consumeDeliveryAddressDraft(): DeliveryAddressDraft | null {
  const row = peekDeliveryAddressDraft();
  if (typeof window !== "undefined") {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }
  return row;
}

export function clearDeliveryAddressDraft(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}