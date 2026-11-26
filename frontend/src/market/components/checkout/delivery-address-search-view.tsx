"use client";

import { MagnifyingGlass, MapPin, X } from "@phosphor-icons/react";
import { startTransition, useCallback, useEffect, useRef, useState } from "react";

import { useSiteConfig } from "@/market/components/site-config-provider";
import { EmptyState } from "@/market/components/ui/empty-state";
import { useLocalizedRouter } from "@/market/components/ui/localized-link";
import { Spinner } from "@/market/components/ui/spinner";
import { ClientApiError } from "@/market/lib/api";
import { cn } from "@/market/lib/cn";
import { geocodePlace, suggestPlaces, type PlaceSuggestItem } from "@/market/lib/delivery";
import { saveDeliveryMapFocus } from "@/market/lib/delivery-map-focus";
import { dictionaries } from "@/market/lib/i18n";
import {
  markPlacesYandexDead,
  resolvePlacesMode,
} from "@/market/lib/pickup-places-mode";
import { peekQueryCache, writeQueryCache } from "@/market/lib/query-cache";
import { setTelegramBackIntercept } from "@/market/lib/telegram-back-intercept";
import { requestDeviceLocation } from "@/market/lib/telegram-webapp";
import { useClientLocale } from "@/market/lib/use-client-locale";

const SEARCH_DEBOUNCE_MS = 450;

function suggestCacheKey(q: string, lat?: number | null, lng?: number | null) {
  const ull =
    lat != null && lng != null ? `:${lat.toFixed(3)}:${lng.toFixed(3)}` : "";
  return `places:suggest:${q.trim().toLowerCase()}:8${ull}`;
}

export function DeliveryAddressSearchView({ initialQuery = "" }: { initialQuery?: string }) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const router = useLocalizedRouter();
  const { yandexMapsApiKey, yandexPlacesConfigured } = useSiteConfig();
  const mapKey = yandexMapsApiKey.trim();

  const inputRef = useRef<HTMLInputElement>(null);
  const requestIdRef = useRef(0);
  const draftRef = useRef(initialQuery);
  const userLocRef = useRef<{ lat: number; lng: number } | null>(null);

  const [draft, setDraft] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery.trim());
  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [placeItems, setPlaceItems] = useState<PlaceSuggestItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [picking, setPicking] = useState(false);
  const [placesDead, setPlacesDead] = useState(
    () => resolvePlacesMode(yandexPlacesConfigured, mapKey) !== "yandex",
  );

  draftRef.current = draft;
  userLocRef.current = userLoc;

  const draftTrim = draft.trim();
  const searchPending = draftTrim !== query;
  const searching = query.length >= 2;
  const filled = draft.length > 0;
  const showBusy =
    picking ||
    (searchPending && draftTrim.length >= 2 && placeItems.length === 0) ||
    (loading && searching && placeItems.length === 0);
  const showEmpty =
    !picking && searching && !searchPending && !loading && placeItems.length === 0;

  const clearSearch = useCallback(() => {
    setDraft("");
    setQuery("");
    setPlaceItems([]);
    setLoading(false);
    requestIdRef.current += 1;
  }, []);

  const commitQuery = useCallback((value: string) => {
    setDraft(value);
    setQuery(value.trim());
  }, []);

  useEffect(() => {
    setPlacesDead(resolvePlacesMode(yandexPlacesConfigured, mapKey) !== "yandex");
  }, [yandexPlacesConfigured, mapKey]);

  useEffect(() => {
    setTelegramBackIntercept(() => {
      if (picking) return true;
      if (draftRef.current.trim() || query) {
        clearSearch();
        inputRef.current?.focus();
        return true;
      }
      // Empty search → history/fallback to delivery map (route table).
      return false;
    });
    return () => setTelegramBackIntercept(null);
  }, [clearSearch, picking, query]);

  useEffect(() => {
    const id = window.setTimeout(() => inputRef.current?.focus(), 80);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void requestDeviceLocation().then((loc) => {
      if (cancelled || !loc) return;
      if (loc.latitude < 37 || loc.latitude > 46 || loc.longitude < 55 || loc.longitude > 74) {
        return;
      }
      setUserLoc({ lat: loc.latitude, lng: loc.longitude });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      const next = draftRef.current.trim();
      startTransition(() => setQuery(next));
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(handle);
  }, [draft]);

  useEffect(() => {
    if (placesDead) {
      setPlaceItems([]);
      setLoading(false);
      return;
    }
    const q = query.trim();
    if (q.length < 2) {
      setPlaceItems([]);
      setLoading(false);
      return;
    }
    const requestId = ++requestIdRef.current;
    const cacheKey = suggestCacheKey(q, userLoc?.lat, userLoc?.lng);
    const cached = peekQueryCache<PlaceSuggestItem[]>(cacheKey);
    if (cached) {
      setPlaceItems(cached);
      setLoading(false);
      return;
    }
    setLoading(true);
    void suggestPlaces(q, {
      results: 8,
      lat: userLoc?.lat,
      lng: userLoc?.lng,
    })
      .then((items) => {
        if (requestId !== requestIdRef.current) return;
        writeQueryCache(cacheKey, items);
        setPlaceItems(items);
      })
      .catch((err) => {
        if (requestId !== requestIdRef.current) return;
        if (err instanceof ClientApiError && err.code === "PLACES_UNAVAILABLE") {
          markPlacesYandexDead();
          setPlacesDead(true);
        }
        setPlaceItems([]);
      })
      .finally(() => {
        if (requestId === requestIdRef.current) setLoading(false);
      });
  }, [query, userLoc, placesDead]);

  const pickPlace = async (item: PlaceSuggestItem) => {
    if (picking) return;
    setPicking(true);
    try {
      const hit = await geocodePlace({
        uri: item.uri || undefined,
        q: item.value || item.title,
      });
      saveDeliveryMapFocus({
        lat: hit.lat,
        lng: hit.lng,
        zoom: 16,
        label: hit.label || item.title || item.value,
        uri: item.uri || undefined,
      });
      router.push("/checkout/delivery");
    } catch {
      setPicking(false);
    }
  };

  return (
    <main className="flex min-h-dvh flex-col bg-cream">
      <div
        className="sticky top-0 z-20 bg-cream/95 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-md"
      >
        <div className="mx-auto flex w-full max-w-[48rem] items-center gap-2">
          <div className="relative flex min-w-0 flex-1 items-center">
            <MagnifyingGlass
              weight="regular"
              size={18}
              className="pointer-events-none absolute left-4 text-muted"
              aria-hidden
            />
            <input
              ref={inputRef}
              type="search"
              enterKeyHint="search"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              value={draft}
              placeholder={t.deliverySearchPlaceholder}
              className={cn(
                "h-12 w-full rounded-full border-0 bg-[var(--card-bg)] pl-11 pr-11 sb-elev-card",
                "font-sans text-[14px] font-medium tracking-body text-ink outline-none",
                "placeholder:font-normal placeholder:text-muted focus-visible:ring-2 focus-visible:ring-gold/35",
              )}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  commitQuery(draft);
                }
              }}
            />
            {filled ? (
              <button
                type="button"
                className="absolute right-2 inline-flex h-8 w-8 items-center justify-center rounded-full text-muted  "
                aria-label={t.closeSearch}
                onClick={clearSearch}
              >
                <X weight="bold" size={14} />
              </button>
            ) : null}
          </div>
        </div>
        {!placesDead && !showEmpty && placeItems.length === 0 ? (
          <p className="mx-auto mt-2 max-w-[48rem] px-1 font-sans text-[12px] font-normal tracking-meta text-muted">
            {t.deliverySearchHint}
          </p>
        ) : null}
      </div>

      <div className="mx-auto flex w-full max-w-[48rem] flex-1 flex-col px-4 py-4">
        {showBusy ? (
          <div className="flex flex-1 items-center justify-center py-10">
            <Spinner className="text-gold" />
          </div>
        ) : showEmpty || placesDead ? (
          <EmptyState
            fill
            icon={<MapPin weight="duotone" size={34} />}
            description={placesDead ? t.pickupPlacesUnavailable : t.deliverySearchEmpty}
          />
        ) : placeItems.length > 0 ? (
          <div className="rounded-[1.4rem] bg-[var(--card-bg)] p-2 sb-elev-card">
            <ul>
              {placeItems.map((item, index) => (
                <li key={`${item.uri || item.value}-${item.title}`}>
                  {index > 0 ? <div className="mx-3 h-px bg-ink/[0.07]" aria-hidden /> : null}
                  <button
                    type="button"
                    disabled={picking}
                    className="flex w-full items-center gap-3 rounded-full px-3 py-3 text-left transition-colors disabled:opacity-60"
                    onClick={() => void pickPlace(item)}
                  >
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream text-gold">
                      <MapPin weight="fill" size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-sans text-[14px] font-medium tracking-body text-ink">
                        {item.title}
                      </span>
                      {item.subtitle ? (
                        <span className="mt-0.5 block truncate font-sans text-[12px] font-medium tracking-meta text-muted sm:text-[13px]">
                          {item.subtitle}
                        </span>
                      ) : null}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </main>
  );
}
