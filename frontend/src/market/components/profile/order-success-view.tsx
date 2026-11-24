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
      <span className="font-sans text-[12px] font-normal tracking-wide text-muted">{label}</span>
      <span
        className={
          strong
            ? "font-display text-[15px] font-bold tracking-tight text-ink"
            : "font-sans text-[13px] font-semibold tracking-wide text-ink"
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
      <section className="overflow-hidden rounded-b-card bg-cream">
        <div className="flex flex-col items-center px-6 py-14 text-center">
          <span
            className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-gold/15 text-gold"
            aria-hidden
          >
            <Check size={32} weight="bold" />
          </span>
          <h1 className="mt-6 font-display text-[1.35rem] font-extrabold tracking-tight text-ink">
            {t.orderSuccessOk}
          </h1>
        </div>
      </section>

      <div className="h-2.5 shrink-0 bg-stone" aria-hidden />

      <section className="overflow-hidden rounded-card bg-cream">
        <div className="px-4 py-6">
          <div className="mx-auto w-full max-w-[48rem] space-y-5">
            <DetailRow label={t.orderIdLabel} value={order.number} />
            <DetailRow label={t.dateLabel} value={formatOrderDate(order.created_at, locale)} />
            <DetailRow
              label={t.subtotal}
              value={formatMoney(String(subtotal), order.currency, null, locale)}
            />
            <DetailRow label={t.shipping} value={shippingLabel} />
            <DetailRow
              label={t.total}
              value={formatMoney(order.total, order.currency, null, locale)}
              strong
            />
          </div>
        </div>
      </section>

      <div className="h-2.5 shrink-0 bg-stone" aria-hidden />

      <section className="flex flex-1 flex-col overflow-hidden rounded-t-card bg-cream" />
    </div>
  );
}
