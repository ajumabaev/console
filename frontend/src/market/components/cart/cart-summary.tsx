"use client";

import { cn } from "@/market/lib/cn";
import { cartItemsLabel, dictionaries } from "@/market/lib/i18n";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { useDisplayCurrency } from "@/market/lib/use-display-currency";

function DetailRow({ label, value, emphasis = false }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className={emphasis ? "font-display text-[15px] font-bold tracking-price text-ink" : "font-sans text-[13px] font-medium tracking-body text-muted sm:text-[14px]"}>{label}</span>
      <span className={emphasis ? "font-display text-[15px] font-bold tracking-price text-ink" : "font-sans text-[13px] font-medium tracking-body text-ink sm:text-[14px]"}>{value}</span>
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
}: {
  itemCount: number;
  subtotal: number;
  shipping: number;
  shippingFree: boolean;
  total: number;
  /** Defaults to `total` (“Итого”); checkout uses `amountDue` (“К оплате”). */
  totalLabel?: string;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const { formatPrice, currency } = useDisplayCurrency();

  return (
    <div className="w-full">
      <h2 className="font-display text-[16px] font-bold tracking-price text-ink">
        {t.checkoutYourOrder}
      </h2>

      <div className="mt-5 space-y-3">
        <DetailRow label={cartItemsLabel(t, locale, itemCount)} value={formatPrice(subtotal, currency)} />
        <DetailRow
          label={t.shipping}
          value={shippingFree ? t.shippingComplimentary : formatPrice(shipping, currency)}
        />
      </div>

      <div className="mt-5 h-px bg-ink/[0.07]" aria-hidden />
      <div className="mt-5">
        <DetailRow emphasis label={totalLabel || t.total} value={formatPrice(total, currency)} />
      </div>
    </div>
  );
}
