/** Yandex Maps JS API 2.1 loader (browser only) — cached + prefetchable. */

import { isInsideTashkent, TASHKENT_BOUNDED_BY } from "@/market/lib/tashkent-bounds";

export type YmapsPlacemark = {
  geometry: { getCoordinates: () => number[] };
  properties: { get: (key: string) => unknown; set: (key: string, value: unknown) => void };
  events: { add: (type: string, handler: (e: unknown) => void) => void };
};

export type YmapsClusterer = {
  add: (items: unknown[] | unknown) => void;
  removeAll: () => void;
};

export type YmapsMap = {
  geoObjects: {
    add: (obj: unknown) => void;
    remove: (obj: unknown) => void;
    removeAll: () => void;
  };
  options: { set: (key: string, value: unknown) => void };
  behaviors: {
    enable: (name: string | string[]) => void;
    disable: (name: string | string[]) => void;
  };
  controls: {
    get: (name: string) => { options: { set: (key: string, value: unknown) => void } } | undefined;
  };
  events: { add: (type: string, handler: (e: unknown) => void) => void };
  setBounds: (
    bounds: number[][],
    options?: { checkZoomRange?: boolean; zoomMargin?: number; duration?: number },
  ) => void;
  setCenter: (
    center: number[],
    zoom?: number,
    options?: { duration?: number; timingFunction?: string; checkZoomRange?: boolean },
  ) => void;
  getCenter: () => number[];
  getZoom: () => number;
  destroy: () => void;
};

export type YmapsSuggestItem = {
  displayName: string;
  value: string;
  type?: string;
};

export type YmapsGeocodeResult = {
  geoObjects: {
    getLength: () => number;
    get: (index: number) => {
      geometry: { getCoordinates: () => number[] };
      getAddressLine?: () => string;
      properties?: { get: (key: string) => unknown };
    } | null;
  };
};

export type YmapsGeoObject = {
  options: { set: (key: string | Record<string, unknown>, value?: unknown) => void };
};

export type YmapsGeoQueryResult = {
  getLength: () => number;
  get: (index: number) => YmapsGeoObject | null;
  addToMap?: (map: YmapsMap) => void;
  each?: (cb: (obj: YmapsGeoObject) => void) => void;
};

export type YmapsApi = {
  ready: (cb: () => void) => void;
  Map: new (
    el: HTMLElement | string,
    state: {
      center: number[];
      zoom: number;
      controls?: string[];
      behaviors?: string[];
    },
    opts?: {
      suppressMapOpenBlock?: boolean;
      yandexMapDisablePoiInteractivity?: boolean;
    },
  ) => YmapsMap;
  Placemark: new (
    coords: number[],
    props?: Record<string, unknown>,
    opts?: Record<string, unknown>,
  ) => YmapsPlacemark;
  Clusterer?: new (opts?: Record<string, unknown>) => YmapsClusterer;
  borders?: {
    load: (
      region: string,
      opts?: { lang?: string; quality?: number },
    ) => Promise<unknown>;
  };
  geoQuery?: (data: unknown) => YmapsGeoQueryResult;
  suggest?: (
    query: string,
    opts?: { results?: number; boundedBy?: number[][] },
  ) => Promise<YmapsSuggestItem[]>;
  geocode?: (
    query: string | number[],
    opts?: { results?: number; boundedBy?: number[][] },
  ) => Promise<YmapsGeocodeResult>;
};

declare global {
  interface Window {
    ymaps?: YmapsApi;
  }
}

const SCRIPT_ID = "storebox-ymaps-2.1";

let loadPromise: Promise<YmapsApi> | null = null;
let loadedKey = "";
let readyCached = false;

export function ymapsLang(locale: string): string {
  if (locale === "uz") return "uz_UZ";
  if (locale === "en") return "en_RU";
  return "ru_RU";
}

export function isYmapsReady(): boolean {
  return readyCached && typeof window !== "undefined" && Boolean(window.ymaps);
}

function cacheKey(apiKey: string, locale: string): string {
  return `${apiKey.trim()}|${ymapsLang(locale)}`;
}

function resolveReady(ymaps: YmapsApi): Promise<YmapsApi> {
  return new Promise((resolve) => {
    ymaps.ready(() => {
      readyCached = true;
      resolve(ymaps);
    });
  });
}

/**
 * Prefetch the JS API (no-op if already loading/ready). Call from checkout
 * so the pickup page does not cold-load the script.
 */
export function prefetchYmaps(apiKey: string, locale: string): void {
  if (typeof window === "undefined") return;
  const key = apiKey.trim();
  if (!key) return;
  void loadYmaps(key, locale).catch(() => {
    /* warm only */
  });
}

export function loadYmaps(apiKey: string, locale: string): Promise<YmapsApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("ymaps is browser-only"));
  }
  const key = apiKey.trim();
  if (!key) {
    return Promise.reject(new Error("missing yandex maps api key"));
  }

  const nextCache = cacheKey(key, locale);
  if (window.ymaps && loadedKey === nextCache) {
    return resolveReady(window.ymaps);
  }
  if (loadPromise && loadedKey === nextCache) return loadPromise;

  // Locale/key changed — drop prior promise; keep script tag if same URL would match.
  loadPromise = null;
  loadedKey = nextCache;

  loadPromise = new Promise((resolve, reject) => {
    const src = `https://api-maps.yandex.ru/2.1/?apikey=${encodeURIComponent(key)}&lang=${ymapsLang(locale)}&load=package.full`;
    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;

    const onReady = () => {
      if (!window.ymaps) {
        loadPromise = null;
        reject(new Error("ymaps failed to load"));
        return;
      }
      void resolveReady(window.ymaps).then(resolve);
    };

    if (existing) {
      if (existing.getAttribute("src") === src && window.ymaps) {
        onReady();
        return;
      }
      // Different lang/key — replace script.
      existing.remove();
    }

    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.async = true;
    script.src = src;
    script.onload = onReady;
    script.onerror = () => {
      loadPromise = null;
      loadedKey = "";
      readyCached = false;
      reject(new Error("ymaps script error"));
    };
    document.head.appendChild(script);
  });

  return loadPromise;
}

export async function ymapsSuggest(
  apiKey: string,
  locale: string,
  query: string,
  opts?: { results?: number },
): Promise<YmapsSuggestItem[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const ymaps = await loadYmaps(apiKey, locale);
  if (!ymaps.suggest) return [];
  const items = await ymaps.suggest(q, {
    results: opts?.results ?? 8,
    boundedBy: TASHKENT_BOUNDED_BY,
  });
  return Array.isArray(items) ? items : [];
}

export async function ymapsGeocodeFirst(
  apiKey: string,
  locale: string,
  query: string,
): Promise<{ lat: number; lng: number; label: string } | null> {
  const q = query.trim();
  if (!q) return null;
  const ymaps = await loadYmaps(apiKey, locale);
  if (!ymaps.geocode) return null;
  const res = await ymaps.geocode(q, { results: 1, boundedBy: TASHKENT_BOUNDED_BY });
  const first = res.geoObjects.get(0);
  if (!first) return null;
  const coords = first.geometry.getCoordinates();
  const lat = Number(coords[0]);
  const lng = Number(coords[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (!isInsideTashkent(lat, lng)) return null;
  const label =
    (typeof first.getAddressLine === "function" ? first.getAddressLine() : "") ||
    String(first.properties?.get?.("text") || q);
  return { lat, lng, label };
}
