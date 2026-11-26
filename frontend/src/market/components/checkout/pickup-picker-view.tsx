"use client";

import { MagnifyingGlass, MapPin } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import { PickupBranchConfirmSheet } from "@/market/components/checkout/pickup-branch-confirm-sheet";
import { PickupYandexMap } from "@/market/components/checkout/pickup-yandex-map";
import { useSiteConfig } from "@/market/components/site-config-provider";
import { EmptyState } from "@/market/components/ui/empty-state";
import { useLocalizedRouter } from "@/market/components/ui/localized-link";
import { Spinner } from "@/market/components/ui/spinner";
import { cn } from "@/market/lib/cn";
import {
  fetchMapBranches,
  peekMapBranches,
  type DeliveryBranch,
} from "@/market/lib/delivery";
import { dictionaries } from "@/market/lib/i18n";
import { consumePickupMapFocus, type PickupMapFocus } from "@/market/lib/pickup-map-focus";
import {
  clearPickupMapDead,
  markPickupMapDead,
} from "@/market/lib/pickup-places-mode";
import { readPickupSelection, savePickupSelection } from "@/market/lib/pickup-selection";
import { setTelegramBackIntercept } from "@/market/lib/telegram-back-intercept";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { prefetchYmaps } from "@/market/lib/yandex-maps";

export function PickupPickerView() {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const router = useLocalizedRouter();
  const { yandexMapsApiKey } = useSiteConfig();
  const mapKey = yandexMapsApiKey.trim();

  const cached = peekMapBranches();
  const [branches, setBranches] = useState<DeliveryBranch[]>(() => cached || []);
  const [selectedCode, setSelectedCode] = useState("");
  const [pendingBranch, setPendingBranch] = useState<DeliveryBranch | null>(null);
  const [loading, setLoading] = useState(() => !(cached && cached.length > 0));
  const [loadError, setLoadError] = useState(false);
  const [mapFocus, setMapFocus] = useState<PickupMapFocus | null>(null);
  const [pendingConfirmCode, setPendingConfirmCode] = useState<string | null>(null);
  const [mapDead, setMapDead] = useState(() => !mapKey);

  useEffect(() => {
    setTelegramBackIntercept(() => {
      if (pendingBranch) {
        setPendingBranch(null);
        return true;
      }
      return false;
    });
    return () => setTelegramBackIntercept(null);
  }, [pendingBranch]);

  useEffect(() => {
    setSelectedCode(readPickupSelection()?.branch_code || "");
    const focus = consumePickupMapFocus();
    setMapFocus(focus);
    if (focus?.branchCode) setPendingConfirmCode(focus.branchCode);
    // Retry map whenever we have a key — sticky dead was causing fallback flash
    // and could never recover (map never remounts → never clears).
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

  useEffect(() => {
    let cancelled = false;
    const hadCache = Boolean(peekMapBranches()?.length);
    if (!hadCache) {
      setLoading(true);
      setLoadError(false);
    }
    void fetchMapBranches()
      .then((items) => {
        if (!cancelled) {
          setBranches(items);
          setLoadError(false);
        }
      })
      .catch(() => {
        if (!cancelled && !peekMapBranches()?.length) {
          setBranches([]);
          setLoadError(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Open confirm after branch search → map focus (once branches are ready).
  useEffect(() => {
    if (!pendingConfirmCode || branches.length === 0) return;
    const branch = branches.find((row) => row.code === pendingConfirmCode);
    if (!branch) return;
    setPendingBranch(branch);
    setPendingConfirmCode(null);
  }, [pendingConfirmCode, branches]);

  const confirmBranch = (branch: DeliveryBranch) => {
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
    setSelectedCode(branch.code);
    setPendingBranch(null);
    router.push("/checkout");
  };

  const onMapUnavailable = () => {
    markPickupMapDead();
    setMapDead(true);
  };

  const onMapAvailable = () => {
    clearPickupMapDead();
    setMapDead(false);
  };

  const empty = !loading && branches.length === 0;
  const showMap = Boolean(mapKey) && !mapDead && !empty;

  return (
    <>
      <main className="fixed inset-0 z-0 bg-cream">
        {loading ? (
          <div className="flex h-full items-center justify-center">
            <Spinner />
          </div>
        ) : empty ? (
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
              description={loadError ? t.pickupDirectoryLoadError : t.deliveryDirectoryEmpty}
            />
          </div>
        ) : showMap ? (
          <PickupYandexMap
            fill
            className="absolute inset-0"
            apiKey={mapKey}
            branches={branches}
            selectedCode={pendingBranch?.code || selectedCode}
            focusTarget={mapFocus}
            onSelect={setPendingBranch}
            onUnavailable={onMapUnavailable}
            onAvailable={onMapAvailable}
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
              description={t.pickupMapFallbackHint}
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
        aria-label={t.pickupSearchPlaceholder}
      >
        <button
          type="button"
          className={cn(
            "flex h-12 w-full items-center gap-3 rounded-full bg-cream/95 px-4 shadow-[0_8px_28px_rgba(18,18,18,0.14)] backdrop-blur-md",
            "font-sans text-[14px] font-normal tracking-body text-muted",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/35",
          )}
          onClick={() => router.push("/checkout/pickup/search")}
        >
          <MagnifyingGlass weight="regular" size={18} className="shrink-0 text-muted" aria-hidden />
          <span className="truncate">
            {mapDead || !mapKey ? t.pickupSearchPlaceholderBranch : t.pickupSearchPlaceholder}
          </span>
        </button>
      </nav>

      <PickupBranchConfirmSheet
        open={Boolean(pendingBranch)}
        branch={pendingBranch}
        onClose={() => setPendingBranch(null)}
        onConfirm={confirmBranch}
      />
    </>
  );
}
