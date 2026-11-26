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
    accent: true,
  });

  if (!initial) {
    return <CheckoutPageSkeleton />;
  }

  const addressLine = initial.line1 || initial.label;

  return (
    <main className="fixed-frame mx-auto w-full max-w-lg px-4 pb-32 pt-6">
      <h1 className="sr-only">{t.deliveryDetailsTitle}</h1>

      <div className="mb-5">
        <span className="mb-2 block px-1 font-sans text-[13px] font-medium tracking-body text-muted sm:text-[14px]">
          {t.addressLabel}
        </span>
        <button
          type="button"
          onClick={openMap}
          className={cn(
            "flex h-12 w-full items-center gap-2 rounded-full border-0 bg-[var(--card-bg)] px-5 sb-elev-card",
            "text-left font-sans text-[13px] font-medium tracking-body text-ink transition-colors sm:text-[14px]",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/35",
          )}
        >
          <span className="min-w-0 flex-1 truncate pr-2">{addressLine}</span>
          <CaretRight className="shrink-0 text-muted" size={16} weight="bold" aria-hidden />
        </button>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-x-3 gap-y-5">
        <TextField
          id="delivery-apartment"
          variant="card"
          label={t.deliveryApartment}
          value={apartment}
          onChange={(e) => setApartment(e.target.value)}
          maxLength={32}
          autoComplete="off"
          disabled={saving}
        />
        <TextField
          id="delivery-entrance"
          variant="card"
          label={t.deliveryEntrance}
          value={entrance}
          onChange={(e) => setEntrance(e.target.value)}
          maxLength={16}
          autoComplete="off"
          disabled={saving}
        />
        <TextField
          id="delivery-floor"
          variant="card"
          label={t.deliveryFloor}
          value={floor}
          onChange={(e) => setFloor(e.target.value)}
          maxLength={16}
          autoComplete="off"
          disabled={saving}
        />
        <TextField
          id="delivery-intercom"
          variant="card"
          label={t.deliveryIntercom}
          value={intercom}
          onChange={(e) => setIntercom(e.target.value)}
          maxLength={24}
          autoComplete="off"
          disabled={saving}
        />
      </div>

      <TextField
        id="delivery-comment"
        variant="card"
        label={t.deliveryCourierComment}
        value={courierComment}
        onChange={(e) => setCourierComment(e.target.value)}
        maxLength={280}
        autoComplete="off"
        disabled={saving}
      />
      <p className="mt-3 px-1 font-sans text-[12px] font-normal leading-relaxed tracking-meta text-muted">
        {t.deliveryCourierCommentHelp}      </p>
    </main>
  );
}