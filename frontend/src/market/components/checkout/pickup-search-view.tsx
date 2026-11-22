"use client";

import { MagnifyingGlass, MapPin, Package, X } from "@phosphor-icons/react";
import { startTransition, useCallback, useEffect, useRef, useState } from "react";

import { PickupBranchConfirmSheet } from "@/market/components/checkout/pickup-branch-confirm-sheet";
import { useSiteConfig } from "@/market/components/site-config-provider";
import { EmptyState } from "@/market/components/ui/empty-state";
import { useLocalizedRouter } from "@/market/components/ui/localized-link";
import { Spinner } from "@/market/components/ui/spinner";
import { ClientApiError, ensureSession } from "@/market/lib/api";
import { cn } from "@/market/lib/cn";
import {
  geocodePlace,
  searchDeliveryBranches,
  suggestPlaces,
  type DeliveryBranch,
  type PlaceSuggestItem,
} from "@/market/lib/delivery";
import { dictionaries } from "@/market/lib/i18n";
import { savePickupMapFocus } from "@/market/lib/pickup-map-focus";
import {
  isPickupMapDead,
  markPlacesYandexDead,
  resolvePlacesMode,
  type PickupPlacesMode,
  writePlacesMode,
} from "@/market/lib/pickup-places-mode";
import { savePickupSelection } from "@/market/lib/pickup-selection";
import { peekQueryCache, writeQueryCache } from "@/market/lib/query-cache";
import { setTelegramBackIntercept } from "@/market/lib/telegram-back-intercept";
import { requestDeviceLocation } from "@/market/lib/telegram-webapp";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { prefetchYmaps } from "@/market/lib/yandex-maps";

/** Wait for typing to settle before hitting search APIs. */
const SEARCH_DEBOUNCE_MS = 450;

function suggestCacheKey(q: string, lat?: number | null, lng?: number | null) {
  const ull =
    lat != null && lng != null ? `:${lat.toFixed(3)}:${lng.toFixed(3)}` : "";
  return `places:suggest:${q.trim().toLowerCase()}:8${ull}`;
}

function branchSearchCacheKey(q: string) {
  return `delivery:branches:search:${q.trim().toLowerCase()}:20`;
}

function parseBranchCoord(value: string | null | undefined): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function PickupSearchView({ initialQuery = "" }: { initialQuery?: string }) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const router = useLocalizedRouter();
  const { yandexMapsApiKey, yandexPlacesConfigured } = useSiteConfig();
  const mapKey = yandexMapsApiKey.trim();
  const mapAvailable = !isPickupMapDead(mapKey);

  const inputRef = useRef<HTMLInputElement>(null);
  const requestIdRef = useRef(0);
  const draftRef = useRef(initialQuery);
  const userLocRef = useRef<{ lat: number; lng: number } | null>(null);
  const modeRef = useRef<PickupPlacesMode>("yandex");

  const [mode, setMode] = useState<PickupPlacesMode>(() =>
    !mapKey || !yandexPlacesConfigured ? "branch" : "yandex",
  );
  const [draft, setDraft] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery.trim());
  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [placeItems, setPlaceItems] = useState<PlaceSuggestItem[]>([]);
  const [branchItems, setBranchItems] = useState<DeliveryBranch[]>([]);
  const [loading, setLoading] = useState(false);
  const [picking, setPicking] = useState(false);
  const [pendingBranch, setPendingBranch] = useState<DeliveryBranch | null>(null);

  draftRef.current = draft;
  userLocRef.current = userLoc;
  modeRef.current = mode;

  const draftTrim = draft.trim();
  const searchPending = draftTrim !== query;
  const searching = query.length >= 2;
  const filled = draft.length > 0;
  const activeItems = mode === "branch" ? branchItems : placeItems;
  const showBusy =
    picking ||
    (searchPending && draftTrim.length >= 2 && activeItems.length === 0) ||
    (loading && searching && activeItems.length === 0);
  const showEmpty =
    !picking &&
    searching &&
    !searchPending &&
    !loading &&
    activeItems.length === 0 &&
    !pendingBranch;

  const placeholder =
    mode === "branch" ? t.pickupSearchPlaceholderBranch : t.pickupSearchPlaceholder;
  const hint = mode === "branch" ? t.pickupSearchHintBranch : t.pickupSearchHint;

  const clearSearch = useCallback(() => {
    setDraft("");
    setQuery("");
    setPlaceItems([]);
    setBranchItems([]);
    setLoading(false);
    requestIdRef.current += 1;
  }, []);

  const commitQuery = useCallback((value: string) => {
    const next = value.trim();
    setDraft(value);
    setQuery(next);
  }, []);

  const confirmBranch = useCallback(
    (branch: DeliveryBranch) => {
      savePickupSelection({
        branch_code: branch.code,
        branch_name: branch.name,
        branch_address: branch.address || "",
        branch_phone: branch.phone || undefined,
        city_code: branch.city_code,
        city_name: branch.city_name || "",
        district_code: branch.district_code || branch.city_code,
        district_name: branch.district_name || "",
        region_code: branch.region_code,
        region_name: branch.region_name || "",
      });
      setPendingBranch(null);
      router.push("/checkout");
    },
    [router],
  );

  useEffect(() => {
    const next = resolvePlacesMode(yandexPlacesConfigured, mapKey);
    setMode(next);
    modeRef.current = next;
  }, [yandexPlacesConfigured, mapKey]);

  useEffect(() => {
    if (mapKey && mapAvailable) prefetchYmaps(mapKey, locale);
  }, [mapKey, mapAvailable, locale]);

  useEffect(() => {
    void ensureSession();
  }, []);

  // Bias Geosuggest with GPS (UZ) — same permission as the map locate button.
  useEffect(() => {
    if (mode !== "yandex") return;
    let cancelled = false;
    void requestDeviceLocation().then((pos) => {
      if (cancelled || !pos) return;
      if (pos.latitude < 37 || pos.latitude > 46 || pos.longitude < 55 || pos.longitude > 74) {
        return;
      }
      setUserLoc({ lat: pos.latitude, lng: pos.longitude });
    });
    return () => {
      cancelled = true;
    };
  }, [mode]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    setTelegramBackIntercept(() => {
      if (picking) return true;
      if (pendingBranch) {
        setPendingBranch(null);
        return true;
      }
      if (draftRef.current.trim() || query) {
        clearSearch();
        inputRef.current?.focus();
        return true;
      }
      return false;
    });
    return () => setTelegramBackIntercept(null);
  }, [clearSearch, picking, pendingBranch, query]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(draftTrim);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [draftTrim]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (!url.pathname.includes("/checkout/pickup/search")) return;
    if (query) url.searchParams.set("q", query);
    else url.searchParams.delete("q");
    const next = `${url.pathname}${url.search}`;
    if (`${window.location.pathname}${window.location.search}` !== next) {
      window.history.replaceState(window.history.state, "", next);
    }
  }, [query]);

  useEffect(() => {
    if (picking || pendingBranch) return;
    if (query.length < 2) {
      setPlaceItems([]);
      setBranchItems([]);
      setLoading(false);
      return;
    }

    const requestId = ++requestIdRef.current;

    if (mode === "branch") {
      setPlaceItems([]);
      const cached = peekQueryCache<DeliveryBranch[]>(branchSearchCacheKey(query));
      if (cached) {
        setBranchItems(cached);
        setLoading(false);
      } else {
        setLoading(true);
      }

      void searchDeliveryBranches(query, { pageSize: 20 })
        .then((res) => {
          if (requestId !== requestIdRef.current || modeRef.current !== "branch") return;
          writeQueryCache(branchSearchCacheKey(query), res.items);
          setBranchItems(res.items);
        })
        .catch(() => {
          if (requestId !== requestIdRef.current || modeRef.current !== "branch") return;
          if (!peekQueryCache<DeliveryBranch[]>(branchSearchCacheKey(query))) {
            setBranchItems([]);
          }
        })
        .finally(() => {
          if (requestId === requestIdRef.current) setLoading(false);
        });
      return;
    }

    // Yandex-only list — never mix with branch directory.
    setBranchItems([]);
    const cached = peekQueryCache<PlaceSuggestItem[]>(
      suggestCacheKey(query, userLoc?.lat, userLoc?.lng),
    );
    if (cached) {
      setPlaceItems(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }

    void suggestPlaces(query, {
      results: 8,
      lat: userLoc?.lat,
      lng: userLoc?.lng,
    })
      .then((rows) => {
        if (requestId !== requestIdRef.current || modeRef.current !== "yandex") return;
        setPlaceItems(rows);
        writePlacesMode("yandex");
      })
      .catch((err) => {
        if (requestId !== requestIdRef.current || modeRef.current !== "yandex") return;
        // Sticky branch search only on confirmed Geosuggest outage.
        if (err instanceof ClientApiError && err.code === "PLACES_UNAVAILABLE") {
          markPlacesYandexDead();
          setPlaceItems([]);
          setMode("branch");
          return;
        }
      })
      .finally(() => {
        if (requestId === requestIdRef.current) setLoading(false);
      });
  }, [query, userLoc, picking, pendingBranch, mode]);

  const pickPlace = async (item: PlaceSuggestItem) => {
    if (picking) return;
    if (!mapAvailable) {
      // Without a usable map — use branch directory search.
      markPlacesYandexDead();
      setMode("branch");
      return;
    }
    setPicking(true);
    setLoading(false);
    try {
      const uri = (item.uri || "").trim();
      const addressText = [item.title, item.subtitle].filter(Boolean).join(", ").trim()
        || (item.value || "").trim();
      // One request: backend resolves uri= first, then address text fallback.
      const geo = await geocodePlace({
        uri: uri || undefined,
        q: addressText || undefined,
      });
      savePickupMapFocus({
        lat: geo.lat,
        lng: geo.lng,
        zoom: 14,
        label: geo.label || item.title,
      });
      router.push("/checkout/pickup");
      // Keep picking=true until unmount so the list never flashes back.
    } catch (err) {
      if (err instanceof ClientApiError && err.code === "PLACES_UNAVAILABLE") {
        markPlacesYandexDead();
        setMode("branch");
      }
      setPicking(false);
    }
  };

  const pickBranch = (branch: DeliveryBranch) => {
    if (picking) return;

    if (!mapAvailable) {
      setPendingBranch(branch);
      return;
    }

    const lat = parseBranchCoord(branch.lat);
    const lng = parseBranchCoord(branch.lng);
    if (lat == null || lng == null) {
      setPendingBranch(branch);
      return;
    }

    setPicking(true);
    setLoading(false);
    savePickupMapFocus({
      lat,
      lng,
      zoom: 15,
      label: branch.name,
      branchCode: branch.code,
    });
    startTransition(() => {
      router.push("/checkout/pickup");
    });
  };

  return (
    <>
      <main
        className="flex min-h-dvh flex-col bg-cream pb-8"
        style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + var(--tg-safe-top, 0px))" }}
      >
        <div className="site-wrap shrink-0 pt-4">
          <form
            className="relative"
            onSubmit={(event) => {
              event.preventDefault();
              commitQuery(draft);
              inputRef.current?.blur();
            }}
          >
            <MagnifyingGlass
              weight="regular"
              size={18}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              ref={inputRef}
              id="pickup-search-field"
              type="search"
              enterKeyHint="search"
              inputMode="search"
              value={draft}
              placeholder={placeholder}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-label={placeholder}
              disabled={picking}
              className={cn(
                "h-12 w-full appearance-none rounded-full border-0 bg-stone px-11 py-0",
                "font-sans text-[14px] font-normal tracking-wide text-ink outline-none",
                "placeholder:text-muted",
                "focus-visible:ring-2 focus-visible:ring-gold/35",
                filled ? "pr-11" : "pr-4",
              )}
              onChange={(event) => setDraft(event.target.value)}
            />
            {filled && !picking ? (
              <button
                type="button"
                aria-label={t.closeDrawer}
                className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-cream hover:text-ink"
                onClick={() => {
                  clearSearch();
                  inputRef.current?.focus();
                }}
              >
                <X weight="bold" size={16} />
              </button>
            ) : null}
          </form>
        </div>

        <div className="site-wrap mt-6 flex min-h-0 flex-1 flex-col">
          {picking || showBusy ? (
            <div className="flex flex-1 items-center justify-center py-16">
              <Spinner />
            </div>
          ) : !searching ? (
            <p className="font-sans text-[13px] font-normal leading-relaxed tracking-wide text-muted">
              {hint}
            </p>
          ) : showEmpty ? (
            <EmptyState
              fill
              icon={<MapPin weight="duotone" size={34} />}
              description={t.pickupSearchEmpty}
            />
          ) : mode === "branch" ? (
            <ul className="divide-y divide-stone/80">
              {branchItems.map((branch) => (
                <li key={branch.code}>
                  <button
                    type="button"
                    disabled={picking}
                    className="flex w-full items-start gap-3 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/35 disabled:opacity-50"
                    onClick={() => pickBranch(branch)}
                  >
                    <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-stone text-muted">
                      <Package weight="regular" size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-sans text-[14px] font-medium tracking-wide text-ink">
                        {branch.name}
                      </span>
                      <span className="mt-1 block font-sans text-[12px] font-normal tracking-wide text-muted">
                        {[branch.address, branch.city_name].filter(Boolean).join(", ")}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="divide-y divide-stone/80">
              {placeItems.map((item) => (
                <li key={`${item.uri || item.value}-${item.title}`}>
                  <button
                    type="button"
                    disabled={picking}
                    className="flex w-full items-start gap-3 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/35 disabled:opacity-50"
                    onClick={() => void pickPlace(item)}
                  >
                    <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-stone text-muted">
                      <MapPin weight="regular" size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-sans text-[14px] font-medium tracking-wide text-ink">
                        {item.title}
                      </span>
                      {item.subtitle ? (
                        <span className="mt-1 block font-sans text-[12px] font-normal tracking-wide text-muted">
                          {item.subtitle}
                        </span>
                      ) : null}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>

      <PickupBranchConfirmSheet
        open={Boolean(pendingBranch)}
        branch={pendingBranch}
        onClose={() => setPendingBranch(null)}
        onConfirm={confirmBranch}
      />
    </>
  );
}
