"use client";

import { BagSimple } from "@phosphor-icons/react";
import { CartItemCard } from "@/market/components/cart/cart-item-card";
import { useCart } from "@/market/components/cart/cart-provider";
import { CartHelpAccordions } from "@/market/components/cart/cart-info-accordion";
import { CartSummary } from "@/market/components/cart/cart-summary";
import { EmptyState } from "@/market/components/ui/empty-state";
import { LocalizedLink, useLocalizedRouter } from "@/market/components/ui/localized-link";
import { CheckboxMark } from "@/market/components/ui/checkbox";
import { Skeleton, SkeletonBlock, CartItemRowSkeleton } from "@/market/components/ui/skeleton";
import {
  cancelPendingCartTrack,
  trackAddToCart,
} from "@/market/lib/analytics";
import { cn } from "@/market/lib/cn";
import { useBottomCta } from "@/market/lib/hooks/use-bottom-cta";
import { cartItemsLabel, dictionaries, t } from "@/market/lib/i18n";
import { AUTH_BUSY_MIN_MS, withMinDelay } from "@/market/lib/min-delay";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { useDisplayCurrency } from "@/market/lib/use-display-currency";
import { useCallback, useEffect, useMemo, useState } from "react";

export function CartView() {
  const { locale } = useClientLocale();
  const copy = dictionaries[locale];
  const { formatUsd } = useDisplayCurrency();
  const router = useLocalizedRouter();
  const { cart, count, loading, pendingItemIds, setQuantity } = useCart();
  const [selected, setSelected] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const itemIds = useMemo(() => cart.items.map((item) => item.id), [cart.items]);
  const selectableIds = useMemo(
    () => cart.items.filter((item) => !item.unavailable).map((item) => item.id),
    [cart.items],
  );

  useEffect(() => {
    setSelected((current) => {
      const still = current.filter((id) => selectableIds.includes(id));
      if (still.length > 0) return still;
      return selectableIds;
    });
  }, [itemIds, selectableIds]);

  const selectedItems = cart.items.filter(
    (item) => selected.includes(item.id) && !item.unavailable,
  );
  const selectedQty = selectedItems.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const allSelected = selectableIds.length > 0 && selectableIds.every((id) => selected.includes(id));
  const subtotal = selectedItems.reduce((sum, item) => sum + Number(item.line_total_usd || 0), 0);
  const shipping = selectedItems.length === 0 ? 0 : Number(cart.shipping_usd || 0);
  const shippingFree = shipping <= 0;
  const total = subtotal + shipping;
  const canCheckout = !loading && count > 0 && selectedItems.length > 0;

  const onQuantity = (itemId: number, quantity: number) => {
    const line = cart.items.find((item) => item.id === itemId);
    const slug = line?.product_slug?.trim();
    if (slug) {
      if (quantity <= 0) cancelPendingCartTrack(slug);
      else trackAddToCart(slug, quantity);
    }
    void setQuantity(itemId, quantity);
  };

  const toggleAll = () => {
    setSelected(allSelected ? [] : selectableIds);
  };

  const onDeleteSelected = useCallback(async () => {
    if (deleting || selected.length === 0) return;
    setDeleting(true);
    try {
      for (const id of selected) {
        const line = cart.items.find((item) => item.id === id);
        const slug = line?.product_slug?.trim();
        if (slug) cancelPendingCartTrack(slug);
      }
      await Promise.all(selected.map((id) => setQuantity(id, 0)));
      setSelected([]);
    } finally {
      setDeleting(false);
    }
  }, [cart.items, deleting, selected, setQuantity]);

  const onCheckout = useCallback(async () => {
    if (!canCheckout || busy) return;
    setBusy(true);
    try {
      await withMinDelay(AUTH_BUSY_MIN_MS, async () => undefined);
      router.push("/checkout");
    } finally {
      setBusy(false);
    }
  }, [busy, canCheckout, router]);

  const onCheckoutClick = useCallback(() => {
    void onCheckout();
  }, [onCheckout]);

  useBottomCta({
    enabled: canCheckout,
    label: copy.proceedToCheckout,
    sublabel: cartItemsLabel(copy, locale, selectedQty),
    disabled: !canCheckout,
    loading: busy,
    onClick: onCheckoutClick,
    detail: copy.total,
    detailValue: formatUsd(total),
    keepTabs: true,
  });

  return (
    <main className="flex min-h-dvh flex-col bg-stone pt-[var(--header-h)]">
      <section
        className={cn(
          "rounded-b-card bg-cream",
          (loading || count === 0) && "flex flex-1 flex-col",
        )}
      >
        <div className={cn("flex flex-1 flex-col px-4 py-6", count === 0 && !loading && "min-h-0")}>
          <div className="mx-auto flex w-full max-w-[48rem] flex-1 flex-col">
            {!loading ? (
              <div>
                <div className="flex items-center justify-between gap-4">
                  <button
                    type="button"
                    disabled={selectableIds.length === 0}
                    aria-label={copy.selectAllItems}
                    className="flex min-w-0 items-center gap-3 border-0 bg-transparent p-0 text-left disabled:opacity-40"
                    onClick={toggleAll}
                  >
                    <CheckboxMark checked={allSelected} />
                    <span className="min-w-0 font-sans text-[13px] font-normal tracking-wide text-ink">
                      {t(copy, "cartSelectedOf", {
                        selected: selectedQty,
                        total: count,
                      })}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={selected.length === 0 || deleting}
                    className="shrink-0 border-0 bg-transparent p-0 font-sans text-[13px] font-normal tracking-wide text-[var(--danger)] disabled:opacity-40"
                    onClick={() => void onDeleteSelected()}
                  >
                    {copy.cartDelete}
                  </button>
                </div>
                {count > 0 ? (
                  <p className="mt-5 font-sans text-[15px] font-medium tracking-wide text-ink">
                    {copy.cartDeliveryCarrier}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className={cn(!loading ? "mt-3" : null, count === 0 && !loading ? "flex flex-1 flex-col" : "space-y-0")}>
              {loading ? (
                <SkeletonBlock className="space-y-0" label="Loading cart">
                  <div className="mb-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <Skeleton className="h-5 w-5 rounded-control" />
                      <Skeleton className="h-3.5 w-28" />
                    </div>
                    <Skeleton className="h-3.5 w-16" />
                  </div>
                  <CartItemRowSkeleton />
                  <CartItemRowSkeleton showDivider={false} />
                </SkeletonBlock>
              ) : count === 0 ? (
                <EmptyState
                  fill
                  icon={<BagSimple size={34} weight="duotone" />}
                  description={copy.cartEmpty}
                  action={
                    <LocalizedLink
                      href="/"
                      className="inline-flex h-12 w-full items-center justify-center rounded-control bg-cta px-8 font-sans text-[13px] font-semibold tracking-cta text-[var(--on-cta)] no-underline hover:bg-cta-hover"
                    >
                      {copy.continueShopping}
                    </LocalizedLink>
                  }
                />
              ) : (
                cart.items.map((item, index) => (
                  <CartItemCard
                    key={item.id}
                    item={item}
                    selected={selected.includes(item.id)}
                    showDivider={index < cart.items.length - 1}
                    onToggle={() =>
                      setSelected((current) =>
                        current.includes(item.id)
                          ? current.filter((id) => id !== item.id)
                          : [...current, item.id],
                      )
                    }
                    onQuantity={(quantity) => onQuantity(item.id, quantity)}
                    onDelete={() => onQuantity(item.id, 0)}
                    pending={pendingItemIds.has(item.id)}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {!loading && count > 0 ? (
        <>
          <div className="h-2.5 shrink-0 bg-stone" aria-hidden />
          <section className="rounded-card bg-cream">
            <div className="px-4 py-8 sm:px-6">
              <CartSummary
                itemCount={selectedQty}
                subtotal={subtotal}
                shipping={shipping}
                shippingFree={shippingFree}
                total={total}
                showEta
              />
            </div>
          </section>
          <div className="h-2.5 shrink-0 bg-stone" aria-hidden />
          <section className="flex-1 rounded-t-card bg-cream pb-[var(--bottom-nav-h)]">
            <div className="px-4 pt-6 pb-12 sm:px-6">
              <CartHelpAccordions />
            </div>
          </section>
        </>
      ) : null}

      {!loading && count === 0 ? (
        <>
          <div className="h-2.5 shrink-0 bg-stone" aria-hidden />
          <section className="rounded-t-card bg-cream pb-[var(--bottom-nav-h)]">
            <div className="px-4 pt-6 pb-12 sm:px-6">
              <CartHelpAccordions />
            </div>
          </section>
        </>
      ) : null}
    </main>
  );
}
