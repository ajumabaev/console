"use client";

import { ActionSheet } from "@/market/components/drawers/action-sheet";
import { dictionaries } from "@/market/lib/i18n";
import type { Order } from "@/market/lib/orders";
import { useClientLocale } from "@/market/lib/use-client-locale";

export function PickupCodeSheet({
  open,
  onClose,
  order,
}: {
  open: boolean;
  onClose: () => void;
  order: Order;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const barcode = (order.pickup?.barcode || "").trim();
  const note = (order.pickup?.note || "").trim();

  return (
    <ActionSheet open={open} onClose={onClose} title={t.orderPickupTitle} bodyClassName="!px-0 !pt-0">
      <div className="px-4 pb-2 pt-1">
        {barcode ? (
          <div className="rounded-card border border-ink/10 bg-cream px-3 py-6">
            <p
              className="mx-auto max-w-full break-all text-center font-mono text-[clamp(1.5rem,7vw,2.25rem)] font-semibold leading-tight tracking-[0.08em] text-ink"
              aria-label={barcode}
            >
              {barcode}
            </p>
          </div>
        ) : (
          <p className="font-sans text-[13px] font-normal tracking-wide text-muted">
            {t.orderPickupEmpty}
          </p>
        )}
        {note ? (
          <div className="mt-6 whitespace-pre-wrap font-sans text-[13px] font-normal leading-relaxed tracking-wide text-ink">
            {note}
          </div>
        ) : null}
      </div>
    </ActionSheet>
  );
}
