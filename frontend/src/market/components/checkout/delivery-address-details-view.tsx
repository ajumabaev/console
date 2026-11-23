"use client";

import { useEffect, useMemo, useState } from "react";

import { setTelegramBackIntercept } from "@/market/lib/telegram-back-intercept";

import { TextField } from "@/market/components/ui/text-field";
import { useLocalizedRouter } from "@/market/components/ui/localized-link";
import {
  clearDeliveryAddressDraft,
  peekDeliveryAddressDraft,
} from "@/market/lib/delivery-address-draft";
import {
  readDeliveryAddress,
  saveDeliveryAddress,
  type DeliveryAddressSelection,
} from "@/market/lib/delivery-selection";
import { useBottomCta } from "@/market/lib/hooks/use-bottom-cta";
import { dictionaries } from "@/market/lib/i18n";
import { useClientLocale } from "@/market/lib/use-client-locale";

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

  const initial = useMemo(
    () => peekDeliveryAddressDraft() || readDeliveryAddress(),
    [],
  );

  const [apartment, setApartment] = useState(initial?.apartment || "");
  const [entrance, setEntrance] = useState(initial?.entrance || "");
  const [floor, setFloor] = useState(initial?.floor || "");
  const [intercom, setIntercom] = useState(initial?.intercom || "");
  const [courierComment, setCourierComment] = useState(initial?.courier_comment || "");

  useEffect(() => {
    if (!initial) {
      router.replace("/checkout/delivery");
    }
  }, [initial, router]);

  useEffect(() => {
    setTelegramBackIntercept(() => {
      router.push("/checkout/delivery");
      return true;
    });
    return () => setTelegramBackIntercept(null);
  }, [router]);

  const onSave = () => {
    if (!initial) return;
    const row = mergeDraft(initial, {
      apartment,
      entrance,
      floor,
      intercom,
      courier_comment: courierComment,
    });
    saveDeliveryAddress(row);
    clearDeliveryAddressDraft();
    router.push("/checkout");
  };

  useBottomCta({
    enabled: Boolean(initial),
    label: t.deliverySaveAddress,
    onClick: onSave,
    keepTabs: false,
  });

  if (!initial) {
    return null;
  }

  const addressLine = initial.line1 || initial.label;

  return (
    <main
      className="fixed-frame mx-auto w-full max-w-lg px-4 pb-32 pt-[calc(var(--header-h)+env(safe-area-inset-top,0px)+1rem)]"
    >
      <h1 className="sr-only">{t.deliveryDetailsTitle}</h1>

      <div className="mb-6">
        <label className="mb-2 block font-sans text-[11px] uppercase tracking-[0.2em] text-muted">
          {t.addressLabel}
        </label>
        <div
          tabIndex={-1}
          className="w-full rounded-xl border border-stone bg-stone/40 px-4 py-3.5 font-sans text-[14px] leading-snug tracking-wide text-ink"
        >
          {addressLine}
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-x-4 gap-y-1">
        <TextField
          id="delivery-apartment"
          label={t.deliveryApartment}
          value={apartment}
          onChange={(e) => setApartment(e.target.value)}
          maxLength={32}
          autoComplete="off"
        />
        <TextField
          id="delivery-entrance"
          label={t.deliveryEntrance}
          value={entrance}
          onChange={(e) => setEntrance(e.target.value)}
          maxLength={16}
          autoComplete="off"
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
        />
        <TextField
          id="delivery-intercom"
          label={t.deliveryIntercom}
          value={intercom}
          onChange={(e) => setIntercom(e.target.value)}
          maxLength={24}
          autoComplete="off"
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
        />
      </div>
      <p className="font-sans text-[12px] font-normal leading-relaxed tracking-wide text-muted">
        {t.deliveryCourierCommentHelp}
      </p>
    </main>
  );
}