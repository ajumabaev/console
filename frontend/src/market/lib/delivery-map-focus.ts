/** Session handoff: address search → delivery map focus + confirm. */

export type DeliveryMapFocus = {
  lat: number;
  lng: number;
  zoom?: number;
  label: string;
  uri?: string;
};

const KEY = "storebox:delivery-map-focus";

export function saveDeliveryMapFocus(focus: DeliveryMapFocus): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(focus));
  } catch {
    /* ignore */
  }
}

/** Read and clear pending map focus (once). */
export function consumeDeliveryMapFocus(): DeliveryMapFocus | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    sessionStorage.removeItem(KEY);
    const parsed = JSON.parse(raw) as DeliveryMapFocus;
    const lat = Number(parsed?.lat);
    const lng = Number(parsed?.lng);
    const label = String(parsed?.label || "").trim();
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !label) return null;
    return {
      lat,
      lng,
      zoom: Number.isFinite(Number(parsed.zoom)) ? Number(parsed.zoom) : 16,
      label,
      uri: typeof parsed.uri === "string" && parsed.uri.trim() ? parsed.uri.trim() : undefined,
    };
  } catch {
    return null;
  }
}
