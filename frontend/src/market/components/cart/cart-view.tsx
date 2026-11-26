"use client";

import { BagSimple } from "@phosphor-icons/react";
import { useAuth } from "@/market/components/auth/auth-provider";
import { CartItemCard } from "@/market/components/cart/cart-item-card";
import { useCart } from "@/market/components/cart/cart-provider";
import { CartSummary } from "@/market/components/cart/cart-summary";
import { EmptyState } from "@/market/components/ui/empty-state";
import { useLocalizedRouter } from "@/market/components/ui/localized-link";
import { CheckboxMark } from "@/market/components/ui/checkbox";
import { Skeleton, SkeletonBlock, CartItemRowSkeleton } from "@/market/components/ui/skeleton";
import {
  cancelPendingCartTrack,
  trackAddToCart,
} from "@/market/lib/analytics";
import { COMMERCE_LOCKED_CLASS } from "@/market/lib/commerce-lock";
import { cn } from "@/market/lib/cn";
import { useBottomCta } from "@/market/lib/hooks/use-bottom-cta";
import { usePageHeaderTitle } from "@/market/lib/hooks/use-page-header-title";
import { cartItemsLabel, dictionaries, t } from "@/market/lib/i18n";
import { setCheckoutFlowLock } from "@/market/lib/checkout-flow";
import {
  readCartKnownIds,
  readCartSelectionIds,
  readCartSelectionTouched,
  writeCartKnownIds,
  writeCartSelectionIds,
  writeCartSelectionTouched,
} from "@/market/lib/cart-selection-store";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { useDisplayCurrency } from "@/market/lib/use-display-currency";
import { Fragment, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";

export function CartView() {
  const { locale } = useClientLocale();
  const copy = dictionaries[locale];
  const { formatPrice, currency } = useDisplayCurrency();
  const router = useLocalizedRouter();
  const { canShop } = useAuth();
  const { cart, count, loading, ready, synced, setQuantity } = useCart();
  const hasCachedLines = cart.items.length > 0;
  const showCartLoading =
    !ready || (!synced && !hasCachedLines) || (loading && !hasCachedLines);

  usePageHeaderTitle(copy.cart, { loading: showCartLoading && !hasCachedLines });
  const commerceLocked = !canShop;
  const [selected, setSelected] = useState<number[]>(() => {
    const stored = readCartSelectionIds();
    if (stored?.length) return stored;
    return cart.items.filter((item) => !item.unavailable).map((item) => item.id);
  });
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const selectionTouchedRef = useRef(readCartSelectionTouched());
  // Lines the page has already shown; a line outside this set was just added → selected by default.
  const knownIdsRef = useRef<Set<number> | null>(
    (() => {
      const stored = readCartKnownIds();
      return stored ? new Set(stored) : null;
    })(),
  );

  const selectableIds = useMemo(
    () => cart.items.filter((item) => !item.unavailable).map((item) => item.id),
    [cart.items],
  );
  // Stable key — quantity edits must NOT re-run selection sync (that re-checked deselected rows).
  const selectableKey = selectableIds.join(",");

  useLayoutEffect(() => {
    const known = knownIdsRef.current;
    const added = known ? selectableIds.filter((id) => !known.has(id)) : [];
    if (selectableIds.length > 0) {
      knownIdsRef.current = new Set(selectableIds);
      writeCartKnownIds(selectableIds);
    }
    setSelected((current) => {
      const withAdded = (ids: number[]) => (added.length ? [...ids, ...added.filter((id) => !ids.includes(id))] : ids);
      const still = current.filter((id) => selectableIds.includes(id));
      if (still.length > 0) return withAdded(still);
      // Temp→server id remap: previous ids all vanished, same count → keep selection coverage.
      if (current.length > 0 && current.length === selectableIds.length) {
        return selectableIds;
      }
      if (!selectionTouchedRef.current) {
        return selectableIds;
      }
      const stored = readCartSelectionIds();
      if (stored?.length) {
        const fromStore = stored.filter((id) => selectableIds.includes(id));
        if (fromStore.length) return withAdded(fromStore);
      }
      return withAdded(still);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- selectableKey encodes id set
  }, [selectableKey]);

  useLayoutEffect(() => {
    writeCartSelectionIds(selected);
    writeCartSelectionTouched(selectionTouchedRef.current);
  }, [selected]);

  const selectedItems = cart.items.filter(
    (item) => selected.includes(item.id) && !item.unavailable,
  );
  const selectedQty = selectedItems.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const allSelected = selectableIds.length > 0 && selectableIds.every((id) => selected.includes(id));
  const subtotal = selectedItems.reduce(
    (sum, item) => sum + Number(item.line_total ?? item.line_total_usd ?? 0),
    0,
  );
  const shipping =
    selectedItems.length === 0 ? 0 : Number(cart.shipping ?? cart.shipping_usd ?? 0);
  const shippingFree = shipping <= 0;
  const total = subtotal + shipping;
  const canCheckout = ready && !loading && count > 0 && selectedItems.length > 0;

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
    selectionTouchedRef.current = true;
    writeCartSelectionTouched(true);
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

  const onCheckout = useCallback(() => {
    if (!canCheckout || busy) return;
    setCheckoutFlowLock(true);
    setBusy(true);
    router.push("/checkout");
    window.setTimeout(() => setBusy(false), 400);
  }, [busy, canCheckout, router]);

  const onCheckoutClick = useCallback(() => {
    void onCheckout();
  }, [onCheckout]);

  useBottomCta({
    enabled: canCheckout,
    label: copy.proceedToCheckout,
    sublabel: cartItemsLabel(copy, locale, selectedQty),
    disabled: !canCheckout || commerceLocked,
    loading: busy,
    onClick: onCheckoutClick,
    detail: copy.total,
    detailValue: formatPrice(total, currency),
    keepTabs: true,
  });

  return (
    <main className="flex min-h-[calc(100dvh-var(--header-h))] flex-col bg-stone">
      <section
        className={cn(
          "rounded-b-card",
          (showCartLoading || count === 0) && "flex flex-1 flex-col",
        )}
      >
        <div className={cn("flex flex-1 flex-col px-4 pt-6", !showCartLoading && count > 0 && selectedItems.length > 0 ? "pb-0" : "pb-6", count === 0 && !showCartLoading && "min-h-0")}>
          <div className="mx-auto flex w-full max-w-[48rem] flex-1 flex-col">
            {(hasCachedLines || !showCartLoading) && count > 0 ? (
              <div className={cn(commerceLocked && COMMERCE_LOCKED_CLASS)}>
                <div className="rounded-full bg-[var(--card-bg)] p-2 sb-elev-card">
                <div className="flex items-center justify-between gap-4 px-3 py-2 sm:px-4">
                  <button
                    type="button"
                    disabled={selectableIds.length === 0}
                    aria-label={copy.selectAllItems}
                    className="flex min-w-0 items-center gap-3 border-0 bg-transparent p-0 text-left disabled:opacity-40"
                    onClick={toggleAll}
                  >
                    <CheckboxMark checked={allSelected} />
                    <span className="min-w-0 font-sans text-[15px] font-medium tracking-cta text-muted">
                      {splitNumbers(t(copy, "cartSelectedOf", {
                        selected: selectedQty,
                        total: count,
                      }))}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={selected.length === 0 || deleting}
                    className="shrink-0 border-0 bg-transparent p-0 font-sans text-[13px] font-medium tracking-cta text-[var(--danger)] transition-colors sm:text-[14px] disabled:opacity-40"
                    onClick={() => void onDeleteSelected()}
                  >
                    {copy.cartDelete}
                  </button>
                </div>
              </div>
              </div>
            ) : null}

            <div
              className={cn(
                !showCartLoading && count > 0 ? "mt-5" : null,
                count === 0 && !showCartLoading ? "flex flex-1 flex-col" : "space-y-3",
              )}
            >
              {showCartLoading ? (
                <SkeletonBlock className="space-y-3" label="Loading cart">
                  <div className="mb-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <Skeleton className="h-5 w-5 rounded-control" />
                      <Skeleton className="h-3.5 w-28" />
                    </div>
                    <Skeleton className="h-3.5 w-16" />
                  </div>
                  <CartItemRowSkeleton />
                  <CartItemRowSkeleton />
                </SkeletonBlock>
              ) : synced && count === 0 ? (
                <EmptyState
                  fill
                  icon={<BagSimple size={34} weight="duotone" />}
                  description={copy.cartEmpty}
                />
              ) : (
                <div className="rounded-[1.4rem] bg-[var(--card-bg)] p-2 sb-elev-card">
                {cart.items.map((item, index) => (
                  <Fragment key={item.variant_id ? `v${item.variant_id}` : `i${item.id}`}>
                    {index > 0 ? <div className="mx-3 h-px bg-ink/[0.07]" aria-hidden /> : null}
                    <CartItemCard
                    item={item}
                    commerceLocked={commerceLocked}
                    selected={selected.includes(item.id)}
                    onToggle={() => {
                      selectionTouchedRef.current = true;
                      writeCartSelectionTouched(true);
                      setSelected((current) =>
                        current.includes(item.id)
                          ? current.filter((id) => id !== item.id)
                          : [...current, item.id],
                      );
                    }}
                    onQuantity={(quantity) => onQuantity(item.id, quantity)}
                    onDelete={() => onQuantity(item.id, 0)}
                  />
                  </Fragment>
                  ))}
                  </div>
)}
            </div>
          </div>
        </div>
      </section>

      {!showCartLoading && count > 0 && selectedItems.length > 0 ? (
        <>
          <section className="site-wrap pt-5 pb-2">
            <div className="rounded-[1.4rem] bg-[var(--card-bg)] p-2 sb-elev-card">
              <div className="px-3 py-5 sm:px-4 sm:py-6">
                <CartSummary
                  itemCount={selectedQty}
                  subtotal={subtotal}
                  shipping={shipping}
                  shippingFree={shippingFree}
                  total={total}
                />
              </div>
            </div>
          </section>
        </>
      ) : null}
    </main>
  );
}

/** Highlight digits (counts) in a label — same treatment as the search results count. */
function splitNumbers(text: string) {
  return text.split(/(\d+)/).map((part, i) =>
    /^\d+$/.test(part) ? (
      <span key={i} className="font-display font-bold text-ink">
        {part}
      </span>
    ) : (
      part
    ),
  );
}