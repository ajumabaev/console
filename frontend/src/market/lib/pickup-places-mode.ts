/** Sticky session modes for pickup search / map when Yandex is confirmed down. */

export type PickupPlacesMode = "yandex" | "bts";

const PLACES_MODE_KEY = "storebox:pickup-places-mode";
const MAP_DEAD_KEY = "storebox:pickup-map-dead";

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
  if (raw === "bts" || raw === "yandex") return raw;
  return null;
}

export function writePlacesMode(mode: PickupPlacesMode): void {
  writeSession(PLACES_MODE_KEY, mode);
}

/**
 * Resolve search mode without flicker:
 * - map confirmed dead → BTS only for this view (do not poison places sticky)
 * - sticky `bts` wins for the session (only after PLACES_UNAVAILABLE)
 * - missing server places keys → BTS immediately (guaranteed dead)
 * - otherwise Yandex until PLACES_UNAVAILABLE is confirmed
 */
export function resolvePlacesMode(
  placesConfigured: boolean,
  mapKey = "",
): PickupPlacesMode {
  if (isPickupMapDead(mapKey)) return "bts";
  const sticky = readPlacesMode();
  if (sticky === "bts") return "bts";
  if (!placesConfigured) {
    writePlacesMode("bts");
    return "bts";
  }
  if (sticky === "yandex") return "yandex";
  writePlacesMode("yandex");
  return "yandex";
}

/** Call only on confirmed PLACES_UNAVAILABLE (503), never on empty results. */
export function markPlacesYandexDead(): void {
  writePlacesMode("bts");
}

/** Sticky map-dead after JS Maps failed to load (or no maps key). */
export function isPickupMapDead(mapKey: string): boolean {
  if (!mapKey.trim()) return true;
  return readSession(MAP_DEAD_KEY) === "1";
}

/** Call only after Yandex Maps JS load/init hard-fails. */
export function markPickupMapDead(): void {
  writeSession(MAP_DEAD_KEY, "1");
}

/** Clear a sticky dead flag after the map successfully loads (recovers false positives). */
export function clearPickupMapDead(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(MAP_DEAD_KEY);
  } catch {
    /* ignore */
  }
}
