"use client";

import { NavigationArrow } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";

import { Spinner } from "@/market/components/ui/spinner";
import { cn } from "@/market/lib/cn";
import { dictionaries } from "@/market/lib/i18n";
import { requestDeviceLocation } from "@/market/lib/telegram-webapp";
import { useClientLocale } from "@/market/lib/use-client-locale";
import {
  isYmapsReady,
  loadYmaps,
  type YmapsApi,
  type YmapsMap,
  type YmapsPlacemark,
} from "@/market/lib/yandex-maps";
import { TASHKENT_BOUNDED_BY, TASHKENT_CENTER } from "@/market/lib/tashkent-bounds";

/** Pan/zoom cage — Tashkent only (same bbox as places API). */
const MAP_RESTRICT: number[][] = TASHKENT_BOUNDED_BY;

export function DeliveryYandexMap({
  apiKey,
  focusTarget = null,
  onCenterChange,
  onUnavailable,
  onAvailable,
  className,
}: {
  apiKey: string;
  focusTarget?: { lat: number; lng: number; zoom?: number } | null;
  onCenterChange?: (coords: { lat: number; lng: number }) => void;
  onUnavailable?: () => void;
  onAvailable?: () => void;
  className?: string;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<YmapsMap | null>(null);
  const ymapsRef = useRef<YmapsApi | null>(null);
  const userMarkRef = useRef<YmapsPlacemark | null>(null);
  const onCenterChangeRef = useRef(onCenterChange);
  const onUnavailableRef = useRef(onUnavailable);
  const onAvailableRef = useRef(onAvailable);
  const youAreHereRef = useRef(t.pickupYouAreHere);
  const focusAppliedRef = useRef("");
  const unavailableNotifiedRef = useRef(false);
  const centerEmitRef = useRef(0);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [mapEpoch, setMapEpoch] = useState(0);
  const [showColdSpinner, setShowColdSpinner] = useState(() => !isYmapsReady());
  const [locating, setLocating] = useState(false);

  onCenterChangeRef.current = onCenterChange;
  onUnavailableRef.current = onUnavailable;
  onAvailableRef.current = onAvailable;
  youAreHereRef.current = t.pickupYouAreHere;

  const emitCenter = () => {
    const map = mapRef.current;
    if (!map) return;
    const coords = map.getCenter();
    if (!coords || coords.length < 2) return;
    const lat = Number(coords[0]);
    const lng = Number(coords[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    onCenterChangeRef.current?.({ lat, lng });
  };

  const scheduleEmitCenter = () => {
    if (centerEmitRef.current) window.clearTimeout(centerEmitRef.current);
    centerEmitRef.current = window.setTimeout(() => {
      centerEmitRef.current = 0;
      emitCenter();
    }, 320);
  };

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
            userMarkRef.current = null;
          }
          const map = new ymaps.Map(
            containerRef.current,
            {
              center: TASHKENT_CENTER,
              zoom: 12,
              controls: [],
              behaviors: ["drag", "multiTouch", "dblClickZoom", "scrollZoom"],
            },
            {
              suppressMapOpenBlock: true,
              yandexMapDisablePoiInteractivity: true,
            },
          );
          map.options.set("restrictMapArea", MAP_RESTRICT);
          map.behaviors.enable(["drag", "multiTouch", "dblClickZoom"]);
          map.events.add("actionend", () => scheduleEmitCenter());
          map.events.add("click", (e: unknown) => {
            const ev = e as { get?: (key: string) => number[] };
            const coords = ev.get?.("coords");
            if (!coords || coords.length < 2) return;
            const lat = Number(coords[0]);
            const lng = Number(coords[1]);
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
            map.setCenter([lat, lng], map.getZoom(), { duration: 200, checkZoomRange: true });
            scheduleEmitCenter();
          });
          mapRef.current = map;
          unavailableNotifiedRef.current = false;
          setStatus("ready");
          setMapEpoch((n) => n + 1);
          setShowColdSpinner(false);
          onAvailableRef.current?.();
          window.setTimeout(() => emitCenter(), 80);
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
      if (centerEmitRef.current) window.clearTimeout(centerEmitRef.current);
      if (mapRef.current) {
        mapRef.current.destroy();
        mapRef.current = null;
        userMarkRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey, locale]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || status !== "ready" || !focusTarget) return;
    const key = `${focusTarget.lat.toFixed(5)},${focusTarget.lng.toFixed(5)}`;
    if (focusAppliedRef.current === key) return;
    focusAppliedRef.current = key;
    map.setCenter([focusTarget.lat, focusTarget.lng], focusTarget.zoom ?? 16, {
      duration: 300,
      checkZoomRange: true,
    });
    scheduleEmitCenter();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTarget, status, mapEpoch]);

  const locateMe = async () => {
    if (locating || status !== "ready") return;
    setLocating(true);
    try {
      const loc = await requestDeviceLocation();
      if (!loc || !mapRef.current || !ymapsRef.current) return;
      const lat = loc.latitude;
      const lng = loc.longitude;
      if (userMarkRef.current) {
        mapRef.current.geoObjects.remove(userMarkRef.current);
      }
      const mark = new ymapsRef.current.Placemark(
        [lat, lng],
        { hintContent: youAreHereRef.current },
        { preset: "islands#blueCircleDotIcon" },
      );
      mapRef.current.geoObjects.add(mark);
      userMarkRef.current = mark;
      mapRef.current.setCenter([lat, lng], 15, { duration: 280, checkZoomRange: true });
      scheduleEmitCenter();
    } finally {
      setLocating(false);
    }
  };

  return (
    <div className={cn("delivery-ymap relative h-full w-full overflow-hidden bg-stone", className)}>
      <div ref={containerRef} className="absolute inset-0" />
      {(status === "loading" || showColdSpinner) && status !== "error" ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-cream/40">
          <Spinner />
        </div>
      ) : null}
      {status === "ready" ? (
        <button
          type="button"
          className={cn(
            "absolute bottom-[calc(9.5rem+env(safe-area-inset-bottom,0px)+var(--tg-safe-bottom,0px))] right-3 z-20",
            "inline-flex h-11 w-11 items-center justify-center rounded-full bg-cream/95 text-ink shadow-[0_8px_28px_rgba(18,18,18,0.14)] backdrop-blur-md",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/35",
            locating && "opacity-60",
          )}
          aria-label={t.pickupLocateMe}
          disabled={locating}
          onClick={() => void locateMe()}
        >
          {locating ? <Spinner size={18} /> : <NavigationArrow weight="fill" size={18} />}
        </button>
      ) : null}
    </div>
  );
}