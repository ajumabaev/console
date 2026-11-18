/** Session handoff: search → pickup map focus (+ optional branch confirm). */

export type PickupMapFocus = {
  lat: number;
  lng: number;
  zoom?: number;
  label?: string;
  /** When set, open confirm ActionSheet for this BTS branch after focus. */
  branchCode?: string;
};

const KEY = "storebox:pickup-map-focus";

export function savePickupMapFocus(focus: PickupMapFocus): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(focus));
  } catch {
    /* ignore */
  }
}

/** Read and clear pending map focus (once). */
export function consumePickupMapFocus(): PickupMapFocus | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    sessionStorage.removeItem(KEY);
    const parsed = JSON.parse(raw) as PickupMapFocus;
    const lat = Number(parsed?.lat);
    const lng = Number(parsed?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    const branchCode =
      typeof parsed.branchCode === "string" && parsed.branchCode.trim()
        ? parsed.branchCode.trim()
        : undefined;
    return {
      lat,
      lng,
      zoom: Number.isFinite(Number(parsed.zoom)) ? Number(parsed.zoom) : 14,
      label: typeof parsed.label === "string" ? parsed.label : undefined,
      branchCode,
    };
  } catch {
    return null;
  }
}
