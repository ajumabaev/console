"use client";

import { MapPin, MagnifyingGlass } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";

import { DeliveryMapPin } from "@/market/components/checkout/delivery-map-pin";
import { DeliveryYandexMap } from "@/market/components/checkout/delivery-yandex-map";
import { Button } from "@/market/components/ui/button";
import { useSiteConfig } from "@/market/components/site-config-provider";
import { EmptyState } from "@/market/components/ui/empty-state";
import { useLocalizedRouter } from "@/market/components/ui/localized-link";
import { cn } from "@/market/lib/cn";
import {
  peekDeliveryAddressDraft,
  saveDeliveryAddressDraft,
} from "@/market/lib/delivery-address-draft";
import { geocodePlace } from "@/market/lib/delivery";
import { consumeDeliveryMapFocus } from "@/market/lib/delivery-map-focus";
import { readDeliveryAddress } from "@/market/lib/delivery-selection";
import { dictionaries } from "@/market/lib/i18n";
import {
  clearPickupMapDead,
  markPickupMapDead,
} from "@/market/lib/pickup-places-mode";
import { setTelegramBackIntercept } from "@/market/lib/telegram-back-intercept";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { prefetchYmaps } from "@/market/lib/yandex-maps";

function cityFromLabel(label: string): string {
  const parts = label.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) return parts[parts.length - 2] || "";
  return "";
}

export function DeliveryAddressPickerView() {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const router = useLocalizedRouter();
  const { yandexMapsApiKey } = useSiteConfig();
  const mapKey = yandexMapsApiKey.trim();

  const geocodeIdRef = useRef(0);
  const [addressLabel, setAddressLabel] = useState("");
  const [center, setCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [focusTarget, setFocusTarget] = useState<{ lat: number; lng: number; zoom?: number } | null>(
    null,
  );
  const [mapDead, setMapDead] = useState(() => !mapKey);
  const [resolving, setResolving] = useState(false);

  const resolveCenter = useCallback(async (lat: number, lng: number) => {
    const req = ++geocodeIdRef.current;
    setResolving(true);
    setCenter({ lat, lng });
    try {
      const hit = await geocodePlace({ q: `${lng},${lat}` });
      if (req !== geocodeIdRef.current) return;
      const label = (hit.label || "").trim() || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      setAddressLabel(label);
      setCenter({ lat: hit.lat, lng: hit.lng });
    } catch {
      if (req !== geocodeIdRef.current) return;
      setAddressLabel(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      setCenter({ lat, lng });
    } finally {
      if (req === geocodeIdRef.current) setResolving(false);
    }
  }, []);

  useEffect(() => {
    const saved = readDeliveryAddress();
    if (saved) {
      setFocusTarget({ lat: saved.lat, lng: saved.lng, zoom: 16 });
      setAddressLabel(saved.label || saved.line1);
      setCenter({ lat: saved.lat, lng: saved.lng });
    }
    const focus = consumeDeliveryMapFocus();
    if (focus) {
      setFocusTarget({ lat: focus.lat, lng: focus.lng, zoom: focus.zoom });
      setAddressLabel(focus.label);
      setCenter({ lat: focus.lat, lng: focus.lng });
    }
    if (mapKey) {
      clearPickupMapDead();
      setMapDead(false);
    } else {
      setMapDead(true);
    }
  }, [mapKey]);

  useEffect(() => {
    if (mapKey && !mapDead) prefetchYmaps(mapKey, locale);
  }, [mapKey, mapDead, locale]);

  const onCenterChange = useCallback(
    (coords: { lat: number; lng: number }) => {
      void resolveCenter(coords.lat, coords.lng);
    },
    [resolveCenter],
  );

  const onDeliverHere = useCallback(() => {
    if (!center || !addressLabel.trim() || resolving) return;
    const line1 = addressLabel.trim();
    const prev = readDeliveryAddress() || peekDeliveryAddressDraft();
    saveDeliveryAddressDraft({
      label: line1,
      line1,
      city: cityFromLabel(line1),
      lat: center.lat,
      lng: center.lng,
      apartment: prev?.apartment,
      entrance: prev?.entrance,
      floor: prev?.floor,
      intercom: prev?.intercom,
      courier_comment: prev?.courier_comment,
    });
    router.push("/checkout/delivery/details");
  }, [addressLabel, center, resolving, router]);

  const showMap = Boolean(mapKey) && !mapDead;
  const canConfirm = Boolean(center && addressLabel.trim() && !resolving);

  const openDeliverySearch = useCallback(() => {
    const q = addressLabel.trim();
    router.push(q ? `/checkout/delivery/search?q=${encodeURIComponent(q)}` : "/checkout/delivery/search");
  }, [addressLabel, router]);

  return (
    <>
      <main className="fixed inset-0 z-0 bg-cream">
        {showMap ? (
          <>
            <DeliveryYandexMap
              className="absolute inset-0"
              apiKey={mapKey}
              focusTarget={focusTarget}
              onCenterChange={onCenterChange}
              onUnavailable={() => {
                markPickupMapDead();
                setMapDead(true);
              }}
              onAvailable={() => {
                clearPickupMapDead();
                setMapDead(false);
              }}
            />
            <div
              className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-full"
              aria-hidden
            >
              <DeliveryMapPin className="drop-shadow-[0_4px_12px_rgba(0,0,0,0.22)]" />
            </div>
          </>
        ) : (
          <div
            className="flex h-full flex-col px-4"
            style={{
              paddingTop: "calc(var(--header-h) + env(safe-area-inset-top, 0px))",
              paddingBottom:
                "calc(5.5rem + env(safe-area-inset-bottom, 0px) + var(--tg-safe-bottom, 0px))",
            }}
          >
            <EmptyState
              fill
              icon={<MapPin weight="duotone" size={34} />}
              description={t.deliveryMapFallbackHint}
            />
          </div>
        )}
      </main>

      <nav
        className={cn(
          "fixed-frame fixed z-50",
          "bottom-[calc(var(--bottom-nav-offset)+env(safe-area-inset-bottom,0px)+var(--tg-safe-bottom,0px))]",
          "!left-3 !right-3",
        )}
        aria-label={t.deliverySearchPlaceholder}
      >
        <div
          role="search"
          tabIndex={0}
          className={cn(
            "mb-3 flex h-12 w-full cursor-pointer items-center gap-3 rounded-full bg-[var(--card-bg)] px-5 sb-elev-card",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/35",
          )}
          onClick={openDeliverySearch}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openDeliverySearch();
            }
          }}
        >
          {addressLabel.trim() ? (
            <div
              className={cn(
                "min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-sans text-[14px] font-medium tracking-body text-ink",
                "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
                resolving && "opacity-70",
              )}
            >
              {addressLabel}
            </div>
          ) : (
            <>
              <MagnifyingGlass
                weight="regular"
                size={18}
                className="shrink-0 text-muted"
                aria-hidden
              />
              <input
                readOnly
                tabIndex={-1}
                value=""
                placeholder={t.deliverySearchPlaceholder}
                aria-label={t.deliverySearchPlaceholder}
                className="pointer-events-none min-w-0 flex-1 truncate border-0 bg-transparent font-sans text-[14px] font-medium tracking-body text-muted outline-none"
              />
            </>
          )}
        </div>

        {showMap ? (
          <Button
            className="h-12 w-full rounded-full !bg-gold !text-[var(--on-gold)] sb-elev-card"
            disabled={!canConfirm}
            loading={resolving}
            onClick={onDeliverHere}
          >
            {t.deliveryConfirmCta}
          </Button>
        ) : null}
      </nav>
    </>
  );
}