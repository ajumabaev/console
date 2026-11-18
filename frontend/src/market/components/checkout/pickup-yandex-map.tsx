"use client";

import { NavigationArrow } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";

import { Spinner } from "@/market/components/ui/spinner";
import { cn } from "@/market/lib/cn";
import type { DeliveryBranch } from "@/market/lib/delivery";
import { dictionaries } from "@/market/lib/i18n";
import { requestDeviceLocation } from "@/market/lib/telegram-webapp";
import { useClientLocale } from "@/market/lib/use-client-locale";
import {
  loadYmaps,
  isYmapsReady,
  type YmapsApi,
  type YmapsClusterer,
  type YmapsMap,
  type YmapsPlacemark,
} from "@/market/lib/yandex-maps";

function parseCoord(value: string | null | undefined): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Soft UZ frame for initial setBounds — whole country with a little padding. */
const UZ_BOUNDS: number[][] = [
  [37.0, 55.9],
  [45.6, 73.2],
];

/**
 * Pan/zoom cage: wide enough that a phone can show all of Uzbekistan, but
 * still framed by Russia / Kazakhstan / China / India — not free-roam world.
 * Yandex format: [[swLat, swLng], [neLat, neLng]].
 */
const MAP_RESTRICT: number[][] = [
  [25.0, 45.0],
  [55.5, 95.0],
];

export function PickupYandexMap({
  apiKey,
  branches,
  selectedCode,
  onSelect,
  focusTarget = null,
  onUnavailable,
  onAvailable,
  className,
  fill = false,
}: {
  apiKey: string;
  branches: DeliveryBranch[];
  selectedCode?: string;
  onSelect: (branch: DeliveryBranch) => void;
  /** Animate camera to this point (e.g. after Yandex place search). */
  focusTarget?: { lat: number; lng: number; zoom?: number } | null;
  /** Fired once when Maps JS fails to load/init (sticky fallback). */
  onUnavailable?: () => void;
  /** Fired when map successfully becomes ready (clears sticky false-positives). */
  onAvailable?: () => void;
  className?: string;
  /** Edge-to-edge map (pickup page). */
  fill?: boolean;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<YmapsMap | null>(null);
  const clustererRef = useRef<YmapsClusterer | null>(null);
  const ymapsRef = useRef<YmapsApi | null>(null);
  const userMarkRef = useRef<YmapsPlacemark | null>(null);
  const branchMarksRef = useRef<YmapsPlacemark[]>([]);
  const branchesRef = useRef(branches);
  const onSelectRef = useRef(onSelect);
  const onUnavailableRef = useRef(onUnavailable);
  const onAvailableRef = useRef(onAvailable);
  const youAreHereRef = useRef(t.pickupYouAreHere);
  const focusAppliedRef = useRef<string>("");
  const autoLocatedRef = useRef(false);
  const unavailableNotifiedRef = useRef(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [mapEpoch, setMapEpoch] = useState(0);
  const [showColdSpinner, setShowColdSpinner] = useState(() => !isYmapsReady());
  const [locating, setLocating] = useState(false);

  branchesRef.current = branches;
  onSelectRef.current = onSelect;
  onUnavailableRef.current = onUnavailable;
  onAvailableRef.current = onAvailable;
  youAreHereRef.current = t.pickupYouAreHere;

  const notifyUnavailable = () => {
    if (unavailableNotifiedRef.current) return;
    unavailableNotifiedRef.current = true;
    onUnavailableRef.current?.();
  };

  useEffect(() => {
    if (!apiKey.trim()) {
      setStatus("error");
      setShowColdSpinner(false);
      notifyUnavailable();
      return;
    }

    let cancelled = false;
    let rafId = 0;

    const boot = () => {
      if (cancelled) return;
      // Wait for the container — never treat a missing ref as a permanent outage.
      if (!containerRef.current) {
        rafId = window.requestAnimationFrame(boot);
        return;
      }

      const warm = isYmapsReady();
      setShowColdSpinner(!warm);
      if (!warm) setStatus("loading");

      void loadYmaps(apiKey, locale)
        .then((ymaps) => {
          if (cancelled || !containerRef.current) return;
          ymapsRef.current = ymaps;
          if (mapRef.current) {
            mapRef.current.destroy();
            mapRef.current = null;
            clustererRef.current = null;
            userMarkRef.current = null;
            branchMarksRef.current = [];
          }
          const map = new ymaps.Map(
            containerRef.current,
            {
              center: [41.3111, 69.2797],
              zoom: 6,
              controls: [],
              behaviors: ["drag", "multiTouch", "dblClickZoom", "scrollZoom"],
            },
            {
              suppressMapOpenBlock: true,
              yandexMapDisablePoiInteractivity: true,
            },
          );
          if (fill) {
            map.options.set("restrictMapArea", MAP_RESTRICT);
          }
          map.behaviors.enable(["drag", "multiTouch", "dblClickZoom"]);
          mapRef.current = map;
          if (ymaps.Clusterer) {
            const clusterer = new ymaps.Clusterer({
              preset: "islands#invertedNightClusterIcons",
              groupByCoordinates: false,
              clusterDisableClickZoom: false,
              gridSize: 64,
            });
            clustererRef.current = clusterer;
            map.geoObjects.add(clusterer);
          }
          if (fill && ymaps.borders?.load && ymaps.geoQuery) {
            void ymaps.borders
              .load("UZ", {
                lang: locale === "en" ? "en" : locale === "uz" ? "uz" : "ru",
                quality: 2,
              })
              .then((geojson) => {
                if (cancelled || mapRef.current !== map) return;
                const regions = ymaps.geoQuery!(geojson);
                const applyStyle = (region: {
                  options: { set: (key: string, value: unknown) => void };
                }) => {
                  region.options.set("fillColor", "rgba(154, 123, 79, 0.10)");
                  region.options.set("strokeColor", "#9a7b4f");
                  region.options.set("strokeWidth", 2);
                  region.options.set("strokeOpacity", 0.9);
                  region.options.set("interactivityModel", "default#silent");
                  map.geoObjects.add(region);
                };
                if (typeof regions.each === "function") {
                  regions.each(applyStyle);
                } else {
                  for (let i = 0; i < regions.getLength(); i += 1) {
                    const region = regions.get(i);
                    if (region) applyStyle(region);
                  }
                }
              })
              .catch(() => {
                /* borders optional */
              });
          }
          unavailableNotifiedRef.current = false;
          setStatus("ready");
          setMapEpoch((n) => n + 1);
          setShowColdSpinner(false);
          onAvailableRef.current?.();
        })
        .catch(() => {
          if (!cancelled) {
            setStatus("error");
            setShowColdSpinner(false);
            notifyUnavailable();
          }
        });
    };

    boot();

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (mapRef.current) {
        mapRef.current.destroy();
        mapRef.current = null;
        clustererRef.current = null;
        userMarkRef.current = null;
        branchMarksRef.current = [];
      }
    };
  }, [apiKey, locale, fill]);

  useEffect(() => {
    const map = mapRef.current;
    const ymaps = ymapsRef.current;
    if (!map || !ymaps || status !== "ready" || mapEpoch === 0) return;

    const withCoords = branches.filter((b) => parseCoord(b.lat) != null && parseCoord(b.lng) != null);
    const marks = withCoords.map((branch) => {
      const lat = parseCoord(branch.lat)!;
      const lng = parseCoord(branch.lng)!;
      const mark = new ymaps.Placemark(
        [lat, lng],
        {
          balloonContentHeader: branch.name,
          balloonContentBody: [branch.address, branch.city_name].filter(Boolean).join("<br/>"),
          hintContent: branch.name,
          branchCode: branch.code,
        },
        {
          preset:
            selectedCode && selectedCode === branch.code
              ? "islands#darkOrangeDotIcon"
              : "islands#nightDotIcon",
        },
      );
      mark.events.add("click", () => {
        const code = String(mark.properties.get("branchCode") || "");
        const row = branchesRef.current.find((b) => b.code === code);
        if (row) onSelectRef.current(row);
      });
      return mark;
    });

    const clusterer = clustererRef.current;
    if (clusterer) {
      clusterer.removeAll();
      if (marks.length) clusterer.add(marks);
    } else {
      for (const old of branchMarksRef.current) {
        map.geoObjects.remove(old);
      }
      for (const mark of marks) map.geoObjects.add(mark);
    }
    branchMarksRef.current = marks;

    if (withCoords.length === 0) {
      map.setBounds(UZ_BOUNDS, { checkZoomRange: true, zoomMargin: 16 });
      return;
    }
    // Skip auto-fit when a search focus is pending/applied for this session.
    if (focusTarget) return;
    if (withCoords.length === 1) {
      map.setCenter([parseCoord(withCoords[0]!.lat)!, parseCoord(withCoords[0]!.lng)!], 14);
      return;
    }
    // Prefer UZ country frame when showing the full directory.
    if (fill && withCoords.length > 40) {
      map.setBounds(UZ_BOUNDS, { checkZoomRange: true, zoomMargin: 20 });
    } else {
      const bounds = withCoords.map((b) => [parseCoord(b.lat)!, parseCoord(b.lng)!]);
      map.setBounds(bounds, { checkZoomRange: true, zoomMargin: fill ? 40 : 48 });
    }
  }, [branches, selectedCode, status, fill, mapEpoch, focusTarget]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || status !== "ready" || !focusTarget) return;
    const key = `${focusTarget.lat.toFixed(5)},${focusTarget.lng.toFixed(5)}`;
    if (focusAppliedRef.current === key) return;
    focusAppliedRef.current = key;
    map.setCenter([focusTarget.lat, focusTarget.lng], focusTarget.zoom ?? 14, {
      duration: 520,
      timingFunction: "ease-in-out",
      checkZoomRange: true,
    });
  }, [focusTarget, status, mapEpoch]);

  const placeUserMarker = (lat: number, lng: number) => {
    const map = mapRef.current;
    const ymaps = ymapsRef.current;
    if (!map || !ymaps) return;

    const label = youAreHereRef.current;
    if (userMarkRef.current) {
      map.geoObjects.remove(userMarkRef.current);
      userMarkRef.current = null;
    }
    const mark = new ymaps.Placemark(
      [lat, lng],
      {
        iconCaption: label,
        hintContent: label,
      },
      {
        preset: "islands#blueUserIconWithCaption",
        iconCaptionMaxWidth: 140,
      },
    );
    map.geoObjects.add(mark);
    userMarkRef.current = mark;
    map.setCenter([lat, lng], 14, {
      duration: 420,
      timingFunction: "ease-in-out",
      checkZoomRange: true,
    });
  };

  const goToCurrentLocation = () => {
    if (!mapRef.current || locating) return;
    setLocating(true);
    void (async () => {
      try {
        const pos = await requestDeviceLocation();
        if (pos) {
          placeUserMarker(pos.latitude, pos.longitude);
        }
      } finally {
        setLocating(false);
      }
    })();
  };

  // On first open (no search focus), try GPS once — same as the locate button.
  useEffect(() => {
    if (status !== "ready" || mapEpoch === 0 || autoLocatedRef.current) return;
    if (focusTarget) {
      autoLocatedRef.current = true;
      return;
    }
    autoLocatedRef.current = true;
    setLocating(true);
    void (async () => {
      try {
        const pos = await requestDeviceLocation();
        if (pos) {
          placeUserMarker(pos.latitude, pos.longitude);
        }
      } finally {
        setLocating(false);
      }
    })();
  }, [status, mapEpoch, focusTarget]);

  if (!apiKey.trim()) {
    return null;
  }

  return (
    <div
      className={cn(
        "pickup-ymap relative overflow-hidden bg-stone",
        fill ? "h-full w-full" : "rounded-card",
        className,
      )}
    >
      <div
        ref={containerRef}
        className={cn("w-full", fill ? "absolute inset-0 h-full" : "h-[14rem] sm:h-[16rem]")}
      />
      {status === "ready" ? (
        <button
          type="button"
          aria-label={t.pickupLocateMe || "Current location"}
          className={cn(
            "absolute z-10 inline-flex h-11 w-11 items-center justify-center rounded-full",
            "bg-cream/95 text-ink shadow-[0_6px_20px_rgba(18,18,18,0.16)] backdrop-blur-md",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/35",
            fill
              ? "bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px)+var(--tg-safe-bottom,0px))] right-3"
              : "bottom-3 right-3",
          )}
          disabled={locating}
          onClick={goToCurrentLocation}
        >
          {locating ? <Spinner className="size-4" /> : <NavigationArrow weight="fill" size={18} />}
        </button>
      ) : null}
      {/* Full-screen spinner only on cold script load — warm returns skip the flash. */}
      {showColdSpinner ? (
        <div className="absolute inset-0 flex items-center justify-center bg-cream/70">
          <Spinner />
        </div>
      ) : null}
  // Only show the outage copy after a confirmed Maps JS failure — never during boot.
  {status === "error" ? (
        <div className="absolute inset-0 flex items-center justify-center bg-cream/90 px-4 text-center">
          <p className="font-sans text-[12px] font-normal tracking-wide text-muted">
            {t.pickupMapUnavailable}
          </p>
        </div>
      ) : null}
    </div>
  );
}
