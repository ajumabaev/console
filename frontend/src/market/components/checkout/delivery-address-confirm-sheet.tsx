"use client";

import { ActionSheet } from "@/market/components/drawers/action-sheet";
import { Button } from "@/market/components/ui/button";
import { dictionaries } from "@/market/lib/i18n";
import { useClientLocale } from "@/market/lib/use-client-locale";

export type PendingDeliveryAddress = {
  label: string;
  line1: string;
  city?: string;
  lat: number;
  lng: number;
  uri?: string;
};

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="shrink-0 font-sans text-[13px] font-normal tracking-wide text-muted">
        {label}
      </span>
      <span className="min-w-0 text-right font-sans text-[13px] font-normal leading-relaxed tracking-wide text-ink">
        {value}
      </span>
    </div>
  );
}

export function DeliveryAddressConfirmSheet({
  open,
  address,
  onClose,
  onConfirm,
}: {
  open: boolean;
  address: PendingDeliveryAddress | null;
  onClose: () => void;
  onConfirm: (address: PendingDeliveryAddress) => void;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];

  return (
    <ActionSheet open={open} onClose={onClose} title={t.deliveryAddressLabel}>
      {address ? (
        <div className="space-y-6 pb-1">
          <div className="space-y-4">
            <DetailRow label={t.addressLabel} value={address.line1 || address.label} />
            {address.city ? <DetailRow label={t.cityLabel} value={address.city} /> : null}
          </div>
          <div className="pt-1">
            <Button className="h-12 w-full" onClick={() => onConfirm(address)}>
              {t.deliveryConfirmCta}
            </Button>
          </div>
        </div>
      ) : null}
    </ActionSheet>
  );
}
