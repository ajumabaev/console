"use client";

import { Check } from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo } from "react";

import { useCart } from "@/market/components/cart/cart-provider";
import { useLocalizedRouter } from "@/market/components/ui/localized-link";
import { CheckoutPageSkeleton } from "@/market/components/ui/skeleton";
import { invalidateAfterCheckout } from "@/market/lib/cache-invalidation";
import { formatMoney } from "@/market/lib/format";
import { useBottomCta } from "@/market/lib/hooks/use-bottom-cta";
import { usePageHeaderTitle } from "@/market/lib/hooks/use-page-header-title";
import { dictionaries } from "@/market/lib/i18n";
import { formatOrderDate, type Order, type OrderStatus } from "@/market/lib/orders";
import { useClientLocale } from "@/market/lib/use-client-locale";

/** Stay on success for placed / paid pipeline; leave only when payment is still owed or dead. */
const LEAVE_SUCCESS = new Set<OrderStatus>([
  "pending_payment",
  "failed",
  "expired",
  "cancelled",
]);

function DetailRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span
        className={
          strong
            ? "font-display text-[15px] font-bold tracking-price text-ink"
            : "font-sans text-[13px] font-medium tracking-body text-muted sm:text-[14px]"
        }
      >
        {label}
      </span>
      <span
        className={
          strong
            ? "font-display text-[15px] font-bold tracking-price text-ink"
            : "font-sans text-[13px] font-medium tracking-body text-ink sm:text-[14px]"
        }
      >
        {value}
      </span>
    </div>
  );
}
export function OrderSuccessView({
  order,
}: {
  order: Order;
  /** @deprecated awaiting page removed — ignored */
  awaitPayment?: boolean;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const router = useLocalizedRouter();
  const { refreshAfterCheckout } = useCart();
  const leave = LEAVE_SUCCESS.has(order.status);

  usePageHeaderTitle(t.orderPlacedTitle);

  useEffect(() => {
    invalidateAfterCheckout();
    void refreshAfterCheckout();
  }, [refreshAfterCheckout]);

  const subtotal = useMemo(() => {
    if (order.subtotal != null && order.subtotal !== "") return Number(order.subtotal);
    const fromItems = order.items.reduce((sum, item) => sum + Number(item.line_total || 0), 0);
    if (fromItems > 0) return fromItems;
    const shipping = Number(order.shipping || 0);
    return Math.max(0, Number(order.total || 0) - shipping);
  }, [order.items, order.shipping, order.subtotal, order.total]);

  const shipping = Number(order.shipping || 0);
  const shippingLabel =
    shipping <= 0 ? t.shippingComplimentary : formatMoney(String(shipping), order.currency, null, locale);

  const goViewOrder = useCallback(() => {
    router.push(`/orders/${order.id}`);
  }, [order.id, router]);

  const goContinue = useCallback(() => {
    router.push("/");
  }, [router]);

  useBottomCta({
    enabled: !leave,
    label: t.orderSuccessViewOrder,
    onClick: goViewOrder,
    secondary: {
      label: t.continueShopping,
      ariaLabel: t.continueShopping,
      onClick: goContinue,
    },
    accent: true,
  });

  useEffect(() => {
    if (leave) {
      router.replace(`/orders/${order.id}`);
    }
  }, [leave, order.id, router]);

  if (leave) {
    return <CheckoutPageSkeleton />;
  }

  return (
    <div className="flex min-h-[calc(100dvh-var(--header-h))] flex-col bg-stone">
      <div className="site-wrap flex flex-1 flex-col gap-5 pt-6 pb-6">
        <section className="mx-auto w-full max-w-[48rem] rounded-[1.4rem] bg-[var(--card-bg)] p-2 sb-elev-card">
          <div className="flex flex-col items-center px-3 py-8 text-center sm:px-4">
            <span
              className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-gold text-[var(--on-gold)] sb-elev-chip-active"
              aria-hidden
            >
              <Check size={30} weight="bold" />
            </span>
            <h1 className="mt-5 font-display text-[18px] font-bold tracking-price text-ink">
              {t.orderSuccessOk}
            </h1>
          </div>
        </section>

        <section className="mx-auto w-full max-w-[48rem] rounded-[1.4rem] bg-[var(--card-bg)] p-2 sb-elev-card">
          <div className="space-y-5 px-3 py-5 sm:px-4 sm:py-6">
            <DetailRow label={t.orderIdLabel} value={order.number} />
            <DetailRow label={t.dateLabel} value={formatOrderDate(order.created_at, locale)} />
            <DetailRow
              label={t.subtotal}
              value={formatMoney(String(subtotal), order.currency, null, locale)}
            />
            <DetailRow label={t.shipping} value={shippingLabel} />
            <div className="h-px bg-ink/[0.07]" aria-hidden />
            <DetailRow
              label={t.total}
              value={formatMoney(order.total, order.currency, null, locale)}
              strong
            />
          </div>
        </section>
      </div>
    </div>
  );
}