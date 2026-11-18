"use client";

import { Check } from "@phosphor-icons/react";
import { useEffect } from "react";

import { LocalizedLink, useLocalizedRouter } from "@/market/components/ui/localized-link";
import { formatMoney } from "@/market/lib/format";
import { usePageHeaderTitle } from "@/market/lib/hooks/use-page-header-title";
import { dictionaries, t as translate } from "@/market/lib/i18n";
import { formatOrderDate, type Order, type OrderStatus } from "@/market/lib/orders";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { cn } from "@/market/lib/cn";

const ctaClass = cn(
  "inline-flex h-12 w-full items-center justify-center rounded-control px-8",
  "font-sans text-[13px] font-semibold tracking-cta transition-colors",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/35",
);

const PAID_STATUSES = new Set<OrderStatus>([
  "paid",
  "fulfilling",
  "shipped",
  "completed",
]);

function isPaidLike(status: string) {
  return PAID_STATUSES.has(status as OrderStatus);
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
  const paid = isPaidLike(order.status);

  usePageHeaderTitle(translate(t, "orderNumber", { number: order.number }));

  useEffect(() => {
    if (!paid) {
      router.replace(`/orders/${order.id}`);
    }
  }, [paid, order.id, router]);

  if (!paid) return null;

  return (
    <div className="flex min-h-[calc(100dvh-var(--header-h))] flex-col bg-stone">
      <section className="overflow-hidden rounded-b-card bg-cream">
        <div className="flex flex-col items-center px-6 py-14 text-center">
          <span
            className="inline-flex h-16 w-16 items-center justify-center rounded-full text-gold"
            style={{ backgroundColor: "color-mix(in srgb, var(--gold) 18%, var(--cream))" }}
            aria-hidden
          >
            <Check size={32} weight="bold" />
          </span>
          <h1 className="mt-6 font-display text-[1.35rem] font-extrabold tracking-tight text-ink">
            {t.orderSuccessTitle}
          </h1>
        </div>
      </section>

      <div className="h-2.5 shrink-0 bg-stone" aria-hidden />

      <section className="overflow-hidden rounded-card bg-cream">
        <div className="px-4 py-6">
          <div className="mx-auto w-full max-w-[48rem] space-y-5">
            <div className="flex items-baseline justify-between gap-4">
              <span className="font-sans text-[12px] font-normal tracking-wide text-muted">
                {t.orderDetail}
              </span>
              <span className="font-sans text-[13px] font-semibold tracking-wide text-ink">
                №{order.number}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <span className="font-sans text-[12px] font-normal tracking-wide text-muted">
                {formatOrderDate(order.created_at, locale)}
              </span>
              <span className="font-display text-[15px] font-bold tracking-tight text-ink">
                {formatMoney(order.total, order.currency, null, locale)}
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="h-2.5 shrink-0 bg-stone" aria-hidden />

      <section className="flex flex-1 flex-col overflow-hidden rounded-t-card bg-cream pb-10">
        <div className="mx-auto flex w-full max-w-[48rem] flex-col gap-3 px-4 py-8">
          <LocalizedLink
            href={`/orders/${order.id}`}
            className={cn(ctaClass, "bg-cta text-[var(--on-cta)] hover:bg-cta-hover no-underline")}
          >
            {t.orderSuccessViewOrder}
          </LocalizedLink>
          <LocalizedLink
            href="/"
            className={cn(
              ctaClass,
              "border border-ink/15 bg-surface text-ink hover:border-gold hover:text-gold no-underline",
            )}
          >
            {t.continueShopping}
          </LocalizedLink>
        </div>
      </section>
    </div>
  );
}
