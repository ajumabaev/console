"use client";

import { useEffect, useMemo, useState } from "react";

import { useCart } from "@/market/components/cart/cart-provider";
import { PaymentMethodRow } from "@/market/components/checkout/payment-method-row";
import { ProductImage } from "@/market/components/media/product-image";
import { PickupCodeSheet } from "@/market/components/orders/pickup-code-sheet";
import { useSiteConfig } from "@/market/components/site-config-provider";
import { showToast } from "@/market/components/toast/toast-provider";
import { Button } from "@/market/components/ui/button";
import { LocalizedLink, useLocalizedRouter } from "@/market/components/ui/localized-link";
import { ClientApiError, apiFetch } from "@/market/lib/api";
import { mediaUrl, type MediaPayload } from "@/market/lib/catalog";
import { cn } from "@/market/lib/cn";
import { formatMoney } from "@/market/lib/format";
import { useBottomCta } from "@/market/lib/hooks/use-bottom-cta";
import { usePageHeaderTitle } from "@/market/lib/hooks/use-page-header-title";
import { dictionaries, t as translate } from "@/market/lib/i18n";
import {
  fetchOrder,
  formatOrderDate,
  isOrderPickupReady,
  orderStatusKey,
  stripDistrictFromAddress,
  type Order,
  type OrderAddress,
} from "@/market/lib/orders";
import { formatUzPhone } from "@/market/lib/phone-uz";
import { formatLineItemOptions } from "@/market/lib/product";
import { invalidateAfterCheckout } from "@/market/lib/cache-invalidation";
import {
  createPaymentRedirect,
  openExternalPayUrl,
  type PaymentMethodId,
} from "@/market/lib/payment-methods";
import { useClientLocale } from "@/market/lib/use-client-locale";

const STATUS_TONE: Record<string, string> = {
  pending_payment: "bg-gold-muted text-gold",
  paid: "bg-gold-muted text-ink",
  new: "bg-gold-muted text-gold",
  confirmed: "bg-gold-muted text-gold",
  fulfilling: "bg-gold-muted text-gold",
  assembling: "bg-gold-muted text-gold",
  shipped: "bg-gold-muted text-gold",
  delivering: "bg-gold-muted text-gold",
  completed: "bg-gold-muted text-gold",
  cancelled: "bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] text-[var(--danger)]",
  expired: "bg-ink/5 text-muted",
  failed: "bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] text-[var(--danger)]",
};

function isPaymentMethod(value: string | null): value is PaymentMethodId {
  return value === "card" || value === "click" || value === "payme";
}

function recipientDetailFields(address: OrderAddress, t: (typeof dictionaries)["en"]) {
  const fields: { label: string; value: string }[] = [];
  const fullName = address.full_name?.trim();
  const phone = address.phone?.trim();

  if (fullName) fields.push({ label: t.firstName, value: fullName });
  if (phone) fields.push({ label: t.phoneLabel, value: formatUzPhone(phone) || phone });

  return fields;
}

function deliveryAddressFields(address: OrderAddress, t: (typeof dictionaries)["en"]) {
  const fields: { label: string; value: string }[] = [];
  const district = address.district_name?.trim();
  const rawLine1 = (address.branch_address || address.line1)?.trim();
  const line1 = stripDistrictFromAddress(rawLine1 || "", district || "");
  const line2 = address.line2?.trim();
  const country = address.country?.trim();
  const branch = address.branch_name?.trim();

  if (branch) fields.push({ label: t.branchLabel, value: branch });
  if (line1) fields.push({ label: t.addressLabel, value: line1 });
  const apt = address.apartment?.trim();
  const ent = address.entrance?.trim();
  const fl = address.floor?.trim();
  const ic = address.intercom_code?.trim();
  const comment = address.courier_comment?.trim();
  if (apt) fields.push({ label: t.deliveryApartment, value: apt });
  if (ent) fields.push({ label: t.deliveryEntrance, value: ent });
  if (fl) fields.push({ label: t.deliveryFloor, value: fl });
  if (ic) fields.push({ label: t.deliveryIntercom, value: ic });
  if (comment) fields.push({ label: t.deliveryCourierComment, value: comment });
  if (line2) fields.push({ label: t.addressExtra, value: line2 });
  if (district) fields.push({ label: t.districtLabel, value: district });

  if (country && country.toUpperCase() !== "UZ") fields.push({ label: t.countryLabel, value: country });

  return fields;
}

function OrderStatusBadge({ status }: { status: string }) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-control px-2.5 py-1 font-sans text-[11px] font-medium tracking-wide",
        STATUS_TONE[status] || "bg-ink/5 text-muted",
      )}
    >
      {t[orderStatusKey(status)]}
    </span>
  );
}

export function OrderDetailView({ order }: { order: Order }) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const router = useLocalizedRouter();
  const { refreshAfterCheckout } = useCart();
  const { paymentMethods } = useSiteConfig();
  const availablePaymentMethods = useMemo(
    () => paymentMethods.filter((m) => m.available),
    [paymentMethods],
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>("card");
  const [payBusy, setPayBusy] = useState(false);
  const [pickupOpen, setPickupOpen] = useState(false);
  const [liveOrder, setLiveOrder] = useState(order);
  const [coverBySlug, setCoverBySlug] = useState<Record<string, MediaPayload>>({});

  usePageHeaderTitle(translate(t, "orderNumber", { number: order.number }));

  useEffect(() => {
    setLiveOrder(order);
  }, [order]);

  const pickupReady = isOrderPickupReady(liveOrder);

  const openPickupSheet = () => {
    setPickupOpen(true);
    void fetchOrder(order.id)
      .then((next) => setLiveOrder(next))
      .catch(() => {
        /* keep SSR snapshot */
      });
  };

  useBottomCta({
    enabled: pickupReady,
    label: t.orderPickupCta,
    onClick: openPickupSheet,
  });

  useEffect(() => {
    const fromQuery = new URLSearchParams(window.location.search).get("payment");
    if (isPaymentMethod(fromQuery)) setPaymentMethod(fromQuery);
  }, []);

  useEffect(() => {
    if (!availablePaymentMethods.length) return;
    if (!availablePaymentMethods.some((m) => m.id === paymentMethod)) {
      setPaymentMethod(availablePaymentMethods[0]!.id);
    }
  }, [availablePaymentMethods, paymentMethod]);

  useEffect(() => {
    let active = true;
    const slugs = [
      ...new Set(
        order.items
          .filter((item) => item.snapshot?.product_slug && !mediaUrl(item.snapshot.cover ?? undefined))
          .map((item) => item.snapshot!.product_slug!),
      ),
    ];
    if (!slugs.length) return;

    void Promise.all(
      slugs.map(async (slug) => {
        try {
          const product = await apiFetch<{ cover?: MediaPayload }>(`/catalog/products/${encodeURIComponent(slug)}`);
          return [slug, product.cover ?? null] as const;
        } catch {
          return [slug, null] as const;
        }
      }),
    ).then((rows) => {
      if (!active) return;
      const next: Record<string, MediaPayload> = {};
      for (const [slug, cover] of rows) {
        if (cover) next[slug] = cover;
      }
      setCoverBySlug(next);
    });

    return () => {
      active = false;
    };
  }, [order]);

  const onProceedToPayment = async () => {
    setPayBusy(true);
    try {
      const payResult = await createPaymentRedirect(order.id, paymentMethod);
      if (payResult.kind === "already_paid") {
        invalidateAfterCheckout();
        await refreshAfterCheckout();
        router.push(`/orders/${payResult.orderId}/success`);
        return;
      }
      openExternalPayUrl(payResult.payUrl);
      setPayBusy(false);
    } catch (err) {
      const message =
        err instanceof ClientApiError && err.code
          ? t.checkoutError
          : t.checkoutError;
      showToast(message, "error", 3200);
      setPayBusy(false);
    }
  };

  useEffect(() => {
    if (order.status !== "pending_payment") return;

    const checkPaid = async () => {
      try {
        const next = await fetchOrder(order.id);
        if (["paid", "fulfilling", "shipped", "completed"].includes(next.status)) {
          invalidateAfterCheckout();
          void refreshAfterCheckout().then(() => {
            router.push(`/orders/${order.id}/success`);
          });
        }
      } catch {
        /* keep waiting */
      }
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") void checkPaid();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    const timer = window.setInterval(() => {
      void checkPaid();
    }, 3000);

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.clearInterval(timer);
    };
  }, [order.id, order.status, refreshAfterCheckout, router]);

  const pendingPayment = order.status === "pending_payment";
  const address = order.shipping_address;
  const recipientFields = address ? recipientDetailFields(address, t) : [];
  const deliveryFields = address ? deliveryAddressFields(address, t) : [];
  const hasRecipient = recipientFields.length > 0;
  const hasDelivery =
    deliveryFields.length > 0 ||
    Boolean(address?.line1?.trim()) ||
    Boolean(address?.branch_address?.trim());
  return (
    <div className="flex min-h-[calc(100dvh-var(--header-h))] flex-col bg-stone">
      <section className="overflow-hidden rounded-b-card bg-cream">
        <div className="px-4 py-5">
          <div className="mx-auto flex w-full max-w-[48rem] items-center justify-between gap-4">
            <p className="min-w-0 font-sans text-[13px] font-normal tracking-wide text-muted">
              {formatOrderDate(order.created_at, locale)}
            </p>
            <OrderStatusBadge status={order.status} />
          </div>
        </div>
      </section>

      {hasRecipient ? (
        <>
          <div className="h-2.5 shrink-0 bg-stone" aria-hidden />
          <section className="overflow-hidden rounded-card bg-cream">
            <div className="px-4 py-6">
              <div className="mx-auto w-full max-w-[48rem]">
                <h2 className="font-sans text-[15px] font-medium tracking-wide text-ink">
                  {t.recipientLabel}
                </h2>
                <div className="mt-6 space-y-5">
                  {recipientFields.map((field) => (
                    <AddressFieldRow key={field.label} label={field.label} value={field.value} />
                  ))}
                </div>
              </div>
            </div>
          </section>
        </>
      ) : null}

      {hasDelivery ? (
        <>
          <div className="h-2.5 shrink-0 bg-stone" aria-hidden />
          <section className="overflow-hidden rounded-card bg-cream">
            <div className="px-4 py-6">
              <div className="mx-auto w-full max-w-[48rem]">
                <h2 className="font-sans text-[15px] font-medium tracking-wide text-ink">
                  {t.deliveredTo}
                </h2>
                <div className="mt-6 space-y-5">
                  {deliveryFields.map((field) => (
                    <AddressFieldRow key={field.label} label={field.label} value={field.value} />
                  ))}
                </div>
              </div>
            </div>
          </section>
        </>
      ) : null}

      <div className="h-2.5 shrink-0 bg-stone" aria-hidden />

      <section className="overflow-hidden rounded-card bg-cream">
        <div className="px-4 py-6">
          <div className="mx-auto w-full max-w-[48rem]">
            <ul>
              {order.items.map((item, index) => {
                const slug = item.snapshot?.product_slug;
                const src = mediaUrl(
                  item.snapshot?.cover ?? (slug ? coverBySlug[slug] : undefined) ?? undefined,
                );
                const details =
                  formatLineItemOptions(item.snapshot?.options_display, item.snapshot?.options, locale) ||
                  [item.snapshot?.color, item.snapshot?.size].filter(Boolean).join(" · ");
                const lineTotal = formatMoney(item.line_total, order.currency, null, locale);

                return (
                  <li
                    key={`${item.sku}-${index}`}
                    className={cn(
                      "flex gap-3 py-5",
                      index > 0 && "border-t border-ink/10",
                      index === 0 && "pt-0",
                      index === order.items.length - 1 && "pb-0",
                    )}
                  >
                    <ProductImage
                      src={src}
                      alt={item.name}
                      sizes="68px"
                      className="w-[4.25rem] shrink-0 rounded-card"
                    />
                    <div className="min-w-0 flex-1 py-0.5">
                      {slug ? (
                        <LocalizedLink
                          href={`/product/${slug}`}
                          className="font-display text-[15px] font-bold leading-snug tracking-tight text-ink no-underline"
                        >
                          {item.name}
                        </LocalizedLink>
                      ) : (
                        <p className="font-display text-[15px] font-bold leading-snug tracking-tight text-ink">
                          {item.name}
                        </p>
                      )}
                      {details ? (
                        <p className="mt-1.5 font-sans text-[12px] font-normal tracking-wide text-muted">
                          {details}
                        </p>
                      ) : null}
                      <p className="mt-1.5 font-sans text-[12px] font-normal tracking-wide text-muted">
                        {translate(t, "orderItemQty", { count: item.quantity })}
                      </p>
                      <p className="mt-1 font-sans text-[12px] font-normal tracking-wide text-muted">
                        {translate(t, "orderItemCost", { sum: lineTotal })}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      {pendingPayment ? (
        <>
          <div className="h-2.5 shrink-0 bg-stone" aria-hidden />
          <section className="overflow-hidden rounded-card bg-cream">
            <div className="px-4 py-6">
              <div className="mx-auto w-full max-w-[48rem]">
                <h2 className="font-sans text-[15px] font-medium tracking-wide text-ink">
                  {t.checkoutPayment}
                </h2>
                <div className="mt-4 space-y-3">
                  {paymentMethods.map((method) => (
                    <PaymentMethodRow
                      key={method.id}
                      name="order-payment-method"
                      value={method.id}
                      label={t[method.labelKey] || method.id}
                      iconSrc={method.iconSrc}
                      iconSrcs={method.iconSrcs}
                      iconPhosphor={method.iconPhosphor}
                      checked={paymentMethod === method.id}
                      degraded={method.degraded}
                      disabled={!method.available}
                      onChange={(value) => setPaymentMethod(value as PaymentMethodId)}
                    />
                  ))}
                </div>
                <Button
                  className="mt-8 w-full"
                  loading={payBusy}
                  disabled={availablePaymentMethods.length === 0}
                  onClick={() => void onProceedToPayment()}
                >
                  {t.checkoutProceedToPayment}
                </Button>
              </div>
            </div>
          </section>
        </>
      ) : null}

      <div className="h-2.5 shrink-0 bg-stone" aria-hidden />

      <section className="flex flex-1 flex-col overflow-hidden rounded-t-card bg-cream">
        <div className="px-6 py-10">
          <div className="mx-auto w-full max-w-[48rem]">
            <h2 className="font-sans text-[15px] font-medium tracking-wide text-ink">
              {t.checkoutYourOrder}
            </h2>
            <div className="mt-8 space-y-5">
              <SummaryRow
                label={t.subtotal}
                value={formatMoney(order.subtotal || "0", order.currency, null, locale)}
              />
              <SummaryRow
                label={t.shipping}
                value={
                  Number(order.shipping || 0) <= 0
                    ? t.shippingComplimentary
                    : formatMoney(order.shipping || "0", order.currency, null, locale)
                }
              />
            </div>
            <div className="mt-8 border-t border-ink/10 pt-6">
              <SummaryRow
                large
                label={t.total}
                value={formatMoney(order.total, order.currency, null, locale)}
              />
            </div>
          </div>
        </div>
      </section>

      <PickupCodeSheet open={pickupOpen} onClose={() => setPickupOpen(false)} order={liveOrder} />
    </div>
  );
}

function AddressFieldRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="shrink-0 font-sans text-[13px] font-normal tracking-wide text-muted">{label}</span>
      <span className="min-w-0 text-right font-sans text-[13px] font-normal leading-relaxed tracking-wide text-ink">
        {value}
      </span>
    </div>
  );
}

function SummaryRow({ label, value, large }: { label: string; value: string; large?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span
        className={cn(
          "font-sans font-normal",
          large ? "text-[15px] tracking-wide text-ink" : "text-[13px] tracking-wide text-muted",
        )}
      >
        {label}
      </span>
      <span className="font-sans text-[13px] font-normal tracking-wide text-ink">{value}</span>
    </div>
  );
}
