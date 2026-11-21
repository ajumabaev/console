"use client";

import { MagnifyingGlass, MapPin } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";

import {
  DeliveryAddressConfirmSheet,
  type PendingDeliveryAddress,
} from "@/market/components/checkout/delivery-address-confirm-sheet";
import { DeliveryYandexMap } from "@/market/components/checkout/delivery-yandex-map";
import { useSiteConfig } from "@/market/components/site-config-provider";
import { EmptyState } from "@/market/components/ui/empty-state";
import { useLocalizedRouter } from "@/market/components/ui/localized-link";
import { cn } from "@/market/lib/cn";
import { geocodePlace } from "@/market/lib/delivery";
import { consumeDeliveryMapFocus } from "@/market/lib/delivery-map-focus";
import {
  readDeliveryAddress,
  saveDeliveryAddress,
} from "@/market/lib/delivery-selection";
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

  const [pending, setPending] = useState<PendingDeliveryAddress | null>(null);
  const [pin, setPin] = useState<{ lat: number; lng: number; label?: string } | null>(null);
  const [focusTarget, setFocusTarget] = useState<{ lat: number; lng: number; zoom?: number } | null>(
    null,
  );
  const [mapDead, setMapDead] = useState(() => !mapKey);
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    setTelegramBackIntercept(() => {
      if (pending) {
        setPending(null);
        return true;
      }
      return false;
    });
    return () => setTelegramBackIntercept(null);
  }, [pending]);

  useEffect(() => {
    const saved = readDeliveryAddress();
    if (saved) {
      setPin({ lat: saved.lat, lng: saved.lng, label: saved.label });
    }
    const focus = consumeDeliveryMapFocus();
    if (focus) {
      setFocusTarget({ lat: focus.lat, lng: focus.lng, zoom: focus.zoom });
      setPin({ lat: focus.lat, lng: focus.lng, label: focus.label });
      setPending({
        label: focus.label,
        line1: focus.label,
        city: cityFromLabel(focus.label),
        lat: focus.lat,
        lng: focus.lng,
        uri: focus.uri,
      });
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

  const confirmAddress = useCallback(
    (address: PendingDeliveryAddress) => {
      saveDeliveryAddress({
        label: address.label,
        line1: address.line1 || address.label,
        city: address.city || cityFromLabel(address.label),
        lat: address.lat,
        lng: address.lng,
        uri: address.uri,
      });
      setPending(null);
      router.push("/checkout");
    },
    [router],
  );

  const resolveCoords = useCallback(async (lat: number, lng: number) => {
    if (resolving) return;
    setResolving(true);
    setPin({ lat, lng });
    setFocusTarget({ lat, lng, zoom: 16 });
    try {
      const hit = await geocodePlace({ q: `${lng},${lat}` });
      const label = (hit.label || "").trim() || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      setPin({ lat: hit.lat, lng: hit.lng, label });
      setPending({
        label,
        line1: label,
        city: cityFromLabel(label),
        lat: hit.lat,
        lng: hit.lng,
      });
    } catch {
      const label = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      setPending({
        label,
        line1: label,
        city: "",
        lat,
        lng,
      });
    } finally {
      setResolving(false);
    }
  }, [resolving]);

  const showMap = Boolean(mapKey) && !mapDead;

  return (
    <>
      <main className="fixed inset-0 z-0 bg-cream">
        {showMap ? (
          <DeliveryYandexMap
            className="absolute inset-0"
            apiKey={mapKey}
            pin={pin}
            focusTarget={focusTarget}
            onMapClick={(coords) => void resolveCoords(coords.lat, coords.lng)}
            onUnavailable={() => {
              markPickupMapDead();
              setMapDead(true);
            }}
            onAvailable={() => {
              clearPickupMapDead();
              setMapDead(false);
            }}
          />
        ) : (
          <div
            className="flex h-full items-center justify-center px-4"
            style={{
              paddingTop: "calc(var(--header-h) + env(safe-area-inset-top, 0px))",
              paddingBottom:
                "calc(5.5rem + env(safe-area-inset-bottom, 0px) + var(--tg-safe-bottom, 0px))",
            }}
          >
            <EmptyState
              icon={<MapPin weight="duotone" size={40} className="text-muted" />}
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
        <button
          type="button"
          className={cn(
            "flex h-12 w-full items-center gap-3 rounded-full bg-cream/95 px-4 shadow-[0_8px_28px_rgba(18,18,18,0.14)] backdrop-blur-md",
            "font-sans text-[14px] font-normal tracking-wide text-muted",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/35",
          )}
          onClick={() => router.push("/checkout/delivery/search")}
        >
          <MagnifyingGlass weight="regular" size={18} className="shrink-0 text-muted" aria-hidden />
          <span className="truncate">{t.deliverySearchPlaceholder}</span>
        </button>
      </nav>

      <DeliveryAddressConfirmSheet
        open={Boolean(pending)}
        address={pending}
        onClose={() => setPending(null)}
        onConfirm={confirmAddress}
      />
    </>
  );
}
