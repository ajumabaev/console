"use client";

import { cn } from "@/market/lib/cn";
import { cartItemsLabel, dictionaries } from "@/market/lib/i18n";
import { formatCheckoutEtaLabel } from "@/market/lib/orders";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { useDisplayCurrency } from "@/market/lib/use-display-currency";

function DetailRow({
  label,
  value,
  large,
}: {
  label: string;
  value: string;
  large?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span
        className={cn(
          "font-sans font-normal text-muted",
          large ? "text-[15px] tracking-wide text-ink" : "text-[13px] tracking-wide",
        )}
      >
        {label}
      </span>
      <span className="font-sans text-[13px] font-normal tracking-wide text-ink">{value}</span>
    </div>
  );
}

/** Cart breakdown — help accordions and checkout CTA live outside. */
export function CartSummary({
  itemCount,
  subtotal,
  shipping,
  shippingFree,
  total,
  totalLabel,
  showEta = false,
}: {
  itemCount: number;
  subtotal: number;
  shipping: number;
  shippingFree: boolean;
  total: number;
  /** Defaults to `total` (“Итого”); checkout uses `amountDue` (“К оплате”). */
  totalLabel?: string;
  /** Cart only — checkout already has a dedicated ETA section. */
  showEta?: boolean;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const { formatUsd } = useDisplayCurrency();
  const etaLabel = showEta ? formatCheckoutEtaLabel(locale) : "";

  return (
    <div className="w-full">
      <h2 className="font-sans text-[15px] font-medium tracking-wide text-ink">
        {t.checkoutYourOrder}
      </h2>

      <div className="mt-8 space-y-5">
        <DetailRow label={cartItemsLabel(t, locale, itemCount)} value={formatUsd(subtotal)} />
        <DetailRow
          label={t.shipping}
          value={shippingFree ? t.shippingComplimentary : formatUsd(shipping)}
        />
        {etaLabel ? <DetailRow label={t.orderArrivesOn} value={etaLabel} /> : null}
      </div>

      <div className="mt-8 border-t border-ink/10 pt-6">
        <DetailRow large label={totalLabel || t.total} value={formatUsd(total)} />
      </div>
    </div>
  );
}
