"use client";

import { CaretRight } from "@phosphor-icons/react";
import { useEffect, useMemo, useState } from "react";

import { setTelegramBackIntercept } from "@/market/lib/telegram-back-intercept";

import { TextField } from "@/market/components/ui/text-field";
import { useLocalizedRouter } from "@/market/components/ui/localized-link";
import {
  clearDeliveryAddressDraft,
  peekDeliveryAddressDraft,
  saveDeliveryAddressDraft,
} from "@/market/lib/delivery-address-draft";
import {
  readDeliveryAddress,
  saveDeliveryAddress,
  type DeliveryAddressSelection,
} from "@/market/lib/delivery-selection";
import { useBottomCta } from "@/market/lib/hooks/use-bottom-cta";
import { dictionaries } from "@/market/lib/i18n";
import { AUTH_BUSY_MIN_MS, withMinDelay } from "@/market/lib/min-delay";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { CheckoutPageSkeleton } from "@/market/components/ui/skeleton";
import { cn } from "@/market/lib/cn";

function mergeDraft(
  mapDraft: DeliveryAddressSelection,
  extras: Pick<
    DeliveryAddressSelection,
    "apartment" | "entrance" | "floor" | "intercom" | "courier_comment"
  >,
): DeliveryAddressSelection {
  return {
    ...mapDraft,
    apartment: extras.apartment?.trim() || undefined,
    entrance: extras.entrance?.trim() || undefined,
    floor: extras.floor?.trim() || undefined,
    intercom: extras.intercom?.trim() || undefined,
    courier_comment: extras.courier_comment?.trim() || undefined,
  };
}

export function DeliveryAddressDetailsView() {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const router = useLocalizedRouter();

  const [mapBase, setMapBase] = useState<DeliveryAddressSelection | null>(
    () => peekDeliveryAddressDraft() || readDeliveryAddress(),
  );

  const initial = mapBase;

  const [apartment, setApartment] = useState(initial?.apartment || "");
  const [entrance, setEntrance] = useState(initial?.entrance || "");
  const [floor, setFloor] = useState(initial?.floor || "");
  const [intercom, setIntercom] = useState(initial?.intercom || "");
  const [courierComment, setCourierComment] = useState(initial?.courier_comment || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!initial) {
      router.replace("/checkout/delivery");
    }
  }, [initial, router]);

  useEffect(() => {
    setTelegramBackIntercept(() => {
      router.push("/checkout");
      return true;
    });
    return () => setTelegramBackIntercept(null);
  }, [router]);

  const currentDraft = useMemo(
    () =>
      initial
        ? mergeDraft(initial, {
            apartment,
            entrance,
            floor,
            intercom,
            courier_comment: courierComment,
          })
        : null,
    [apartment, courierComment, entrance, floor, initial, intercom],
  );

  const openMap = () => {
    if (!currentDraft) return;
    saveDeliveryAddressDraft(currentDraft);
    router.push("/checkout/delivery");
  };

  const onSave = () => {
    if (!currentDraft || saving) return;
    setSaving(true);
    void (async () => {
      try {
        await withMinDelay(AUTH_BUSY_MIN_MS, async () => {
          saveDeliveryAddress(currentDraft);
          clearDeliveryAddressDraft();
        });
        router.push("/checkout");
      } finally {
        setSaving(false);
      }
    })();
  };

  useBottomCta({
    enabled: Boolean(initial),
    label: t.deliverySaveAddress,
    onClick: onSave,
    loading: saving,
    disabled: saving,
    keepTabs: false,
  });

  if (!initial) {
    return <CheckoutPageSkeleton />;
  }

  const addressLine = initial.line1 || initial.label;

  return (
    <main className="fixed-frame mx-auto w-full max-w-lg px-4 pb-32 pt-6">
      <h1 className="sr-only">{t.deliveryDetailsTitle}</h1>

      <div className="niko-field relative mb-4 pt-6">
        <span
          className={cn(
            "pointer-events-none absolute left-0 top-[2.55rem] origin-left font-sans font-normal will-change-transform",
            "-translate-y-[2.55rem] text-[11px] font-normal uppercase tracking-[0.2em] text-ink",
          )}
        >
          {t.addressLabel}
        </span>
        <button
          type="button"
          onClick={openMap}
          className={cn(
            "flex h-12 w-full items-center gap-2 border-0 border-b border-ink/25 bg-transparent",
            "text-left font-sans text-[13px] font-normal tracking-wide text-ink transition-colors",
            "hover:border-ink focus-visible:border-ink focus-visible:outline-none",
          )}
        >
          <span className="min-w-0 flex-1 truncate pr-2">{addressLine}</span>
          <CaretRight className="shrink-0 text-ink" size={18} weight="bold" aria-hidden />
        </button>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-x-4 gap-y-1">
        <TextField
          id="delivery-apartment"
          label={t.deliveryApartment}
          value={apartment}
          onChange={(e) => setApartment(e.target.value)}
          maxLength={32}
          autoComplete="off"
          disabled={saving}
        />
        <TextField
          id="delivery-entrance"
          label={t.deliveryEntrance}
          value={entrance}
          onChange={(e) => setEntrance(e.target.value)}
          maxLength={16}
          autoComplete="off"
          disabled={saving}
        />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-x-4 gap-y-1">
        <TextField
          id="delivery-floor"
          label={t.deliveryFloor}
          value={floor}
          onChange={(e) => setFloor(e.target.value)}
          maxLength={16}
          autoComplete="off"
          disabled={saving}
        />
        <TextField
          id="delivery-intercom"
          label={t.deliveryIntercom}
          value={intercom}
          onChange={(e) => setIntercom(e.target.value)}
          maxLength={24}
          autoComplete="off"
          disabled={saving}
        />
      </div>

      <div className="mb-2">
        <TextField
          id="delivery-comment"
          label={t.deliveryCourierComment}
          value={courierComment}
          onChange={(e) => setCourierComment(e.target.value)}
          maxLength={280}
          autoComplete="off"
          disabled={saving}
        />
      </div>
      <p className="font-sans text-[12px] font-normal leading-relaxed tracking-wide text-muted">
        {t.deliveryCourierCommentHelp}
      </p>
    </main>
  );
}