import { apiFetch } from "@/market/lib/api";
import {
  fetchQueryCache,
  isQueryCacheFresh,
  peekQueryCache,
  writeQueryCache,
} from "@/market/lib/query-cache";

export type DeliveryRegion = {
  code: string;
  name: string;
};

export type DeliveryCity = {
  code: string;
  name: string;
  region_code: string;
  office_exists: boolean;
};

export type DeliveryBranch = {
  code: string;
  name: string;
  address: string;
  phone: string;
  city_code: string;
  city_name?: string;
  district_code?: string;
  district_name?: string;
  region_code: string;
  region_name?: string;
  lat: string | null;
  lng: string | null;
  working_hours: Record<string, unknown>;
};

const MAP_BRANCHES_KEY = "delivery:branches:map:all";
/** Branches change rarely (BTS sync ~12h) — keep warm for the session. */
const MAP_BRANCHES_STALE_MS = 30 * 60 * 1000;

export async function fetchDeliveryRegions(): Promise<DeliveryRegion[]> {
  const data = await apiFetch<{ items: DeliveryRegion[] }>("/delivery/regions");
  return data.items || [];
}

export async function fetchDeliveryCities(regionCode: string): Promise<DeliveryCity[]> {
  const data = await apiFetch<{ items: DeliveryCity[] }>(
    `/delivery/cities?region=${encodeURIComponent(regionCode)}`,
  );
  return data.items || [];
}

export async function fetchDeliveryBranches(
  cityCode: string,
  regionCode?: string,
): Promise<DeliveryBranch[]> {
  const params = new URLSearchParams({ city: cityCode });
  if (regionCode) params.set("region", regionCode);
  const data = await apiFetch<{ items: DeliveryBranch[] }>(`/delivery/branches?${params}`);
  return data.items || [];
}

export function peekMapBranches(): DeliveryBranch[] | undefined {
  return peekQueryCache<DeliveryBranch[]>(MAP_BRANCHES_KEY);
}

/** Warm map directory + dedupe inflight (call from checkout before opening pickup). */
export function prefetchMapBranches(): void {
  void fetchMapBranches().catch(() => {
    /* warm only */
  });
}

/** All Uzbekistan branches with coordinates (pickup map). Cached in-session. */
export async function fetchMapBranches(opts?: { force?: boolean }): Promise<DeliveryBranch[]> {
  if (!opts?.force && isQueryCacheFresh(MAP_BRANCHES_KEY, MAP_BRANCHES_STALE_MS)) {
    const hit = peekMapBranches();
    if (hit) return hit;
  }
  return fetchQueryCache(MAP_BRANCHES_KEY, async () => {
    const data = await apiFetch<{ items: DeliveryBranch[] }>("/delivery/branches?all=1");
    const items = data.items || [];
    writeQueryCache(MAP_BRANCHES_KEY, items);
    return items;
  });
}

export async function searchDeliveryBranches(
  q: string,
  opts?: { region?: string; city?: string; page?: number; pageSize?: number },
): Promise<{ items: DeliveryBranch[]; total: number; page: number; page_size: number }> {
  const params = new URLSearchParams({ q: q.trim() });
  if (opts?.region) params.set("region", opts.region);
  if (opts?.city) params.set("city", opts.city);
  if (opts?.page != null) params.set("page", String(opts.page));
  if (opts?.pageSize != null) params.set("page_size", String(opts.pageSize));
  const data = await apiFetch<{
    items: DeliveryBranch[];
    total?: number;
    page?: number;
    page_size?: number;
  }>(`/delivery/branches/search?${params}`);
  const items = data.items || [];
  return {
    items,
    total: Number(data.total ?? items.length) || 0,
    page: Number(data.page ?? opts?.page ?? 1) || 1,
    page_size: Number(data.page_size ?? opts?.pageSize ?? items.length) || items.length,
  };
}

export type PlaceSuggestItem = {
  title: string;
  subtitle: string;
  uri: string;
  value: string;
};

const PLACE_SUGGEST_STALE_MS = 10 * 60 * 1000;
const PLACE_GEOCODE_STALE_MS = 30 * 60 * 1000;

function placeGeocodeKey(uri: string, q: string) {
  return `places:geocode:${(uri || q).trim().toLowerCase()}`;
}

/** Yandex Geosuggest via backend (server key). Session-cached. UZ-only. */
export async function suggestPlaces(
  q: string,
  opts?: { results?: number; lat?: number; lng?: number },
): Promise<PlaceSuggestItem[]> {
  const text = q.trim();
  if (text.length < 2) return [];
  const results = opts?.results ?? 8;
  const ull =
    opts?.lat != null && opts?.lng != null
      ? `:${opts.lat.toFixed(3)}:${opts.lng.toFixed(3)}`
      : "";
  const key = `places:suggest:${text.toLowerCase()}:${results}${ull}`;
  if (isQueryCacheFresh(key, PLACE_SUGGEST_STALE_MS)) {
    const hit = peekQueryCache<PlaceSuggestItem[]>(key);
    if (hit) return hit;
  }
  return fetchQueryCache(key, async () => {
    const params = new URLSearchParams({ q: text, results: String(results) });
    if (opts?.lat != null && opts?.lng != null) {
      params.set("lat", String(opts.lat));
      params.set("lng", String(opts.lng));
    }
    const data = await apiFetch<{ items: PlaceSuggestItem[] }>(
      `/delivery/places/suggest?${params}`,
    );
    const items = data.items || [];
    writeQueryCache(key, items);
    return items;
  });
}

/** Yandex Geocoder via backend (server key). Prefer uri from suggest; pass address as q fallback. */
export async function geocodePlace(opts: {
  q?: string;
  uri?: string;
}): Promise<{ lat: number; lng: number; label: string }> {
  const uri = (opts.uri || "").trim();
  const q = (opts.q || "").trim();
  const key = placeGeocodeKey(uri, q);
  if (isQueryCacheFresh(key, PLACE_GEOCODE_STALE_MS)) {
    const hit = peekQueryCache<{ lat: number; lng: number; label: string }>(key);
    if (hit) return hit;
  }
  return fetchQueryCache(key, async () => {
    const params = new URLSearchParams();
    if (uri) params.set("uri", uri);
    if (q) params.set("q", q);
    const data = await apiFetch<{ lat: number; lng: number; label: string }>(
      `/delivery/places/geocode?${params}`,
    );
    writeQueryCache(key, data);
    return data;
  });
}
