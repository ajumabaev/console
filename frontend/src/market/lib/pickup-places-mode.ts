/** Sticky session modes for pickup search / map when Yandex is confirmed down. */

export type PickupPlacesMode = "yandex" | "branch";

const PLACES_MODE_KEY = "storebox:pickup-places-mode";
const MAP_DEAD_KEY = "storebox:pickup-map-dead";
const LEGACY_BTS = "bts";

function readSession(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSession(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

/** Sticky for the tab session once Yandex Geosuggest is confirmed unavailable. */
export function readPlacesMode(): PickupPlacesMode | null {
  const raw = readSession(PLACES_MODE_KEY);
  if (raw === LEGACY_BTS) return "branch";
  if (raw === "branch" || raw === "yandex") return raw;
  return null;
}

export function writePlacesMode(mode: PickupPlacesMode): void {
  writeSession(PLACES_MODE_KEY, mode);
}

export function resolvePlacesMode(
  placesConfigured: boolean,
  mapKey = "",
): PickupPlacesMode {
  if (isPickupMapDead(mapKey)) return "branch";
  const sticky = readPlacesMode();
  if (sticky === "branch") return "branch";
  if (!placesConfigured) {
    writePlacesMode("branch");
    return "branch";
  }
  if (sticky === "yandex") return "yandex";
  writePlacesMode("yandex");
  return "yandex";
}

export function markPlacesYandexDead(): void {
  writePlacesMode("branch");
}

export function isPickupMapDead(mapKey: string): boolean {
  if (!mapKey.trim()) return true;
  return readSession(MAP_DEAD_KEY) === "1";
}

export function markPickupMapDead(): void {
  writeSession(MAP_DEAD_KEY, "1");
}

export function clearPickupMapDead(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(MAP_DEAD_KEY);
  } catch {
    /* ignore */
  }
}