"use client";

import { Trash } from "@phosphor-icons/react";

import { ProductImage } from "@/market/components/media/product-image";
import { QuantityStepper } from "@/market/components/cart/quantity-stepper";
import { CheckboxButton } from "@/market/components/ui/checkbox";
import { useLocalizedRouter } from "@/market/components/ui/localized-link";
import {
  cartItemDisplayCover,
  cartItemDisplayName,
  type CartItem,
} from "@/market/lib/cart";
import { mediaUrl } from "@/market/lib/catalog";
import { COMMERCE_LOCKED_CLASS } from "@/market/lib/commerce-lock";
import { cn } from "@/market/lib/cn";
import { dictionaries } from "@/market/lib/i18n";
import { formatLineItemOptions } from "@/market/lib/product";
import { prefetchProductIntent, warmProductHeroImages } from "@/market/lib/prefetch-product";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { useDisplayCurrency } from "@/market/lib/use-display-currency";

export function CartItemCard({
  item,
  currency: _currency,
  selected,
  onToggle,
  onQuantity,
  onDelete,
  commerceLocked = false,
}: {
  item: CartItem;
  currency?: string;
  selected: boolean;
  onToggle: () => void;
  onQuantity: (quantity: number) => void;
  onDelete: () => void;
  /** @deprecated Ignored — optimistic UI must not flash disabled on sync. */
  pending?: boolean;
  commerceLocked?: boolean;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const router = useLocalizedRouter();
  const { formatPrice } = useDisplayCurrency();
  const unavailable = Boolean(item.unavailable);
  const displayName = cartItemDisplayName(item, t.cartItemUnknown);
  const coverPayload = cartItemDisplayCover(item);
  const src = mediaUrl(coverPayload ?? undefined);
  const details = formatLineItemOptions(item.options_display, item.options, locale);
  const price = formatPrice(item.line_total ?? item.line_total_usd, _currency);
  const canOpen =
    item.product_linkable !== false &&
    Boolean(item.product_slug) &&
    !unavailable;

  const openProduct = () => {
    if (!canOpen || !item.product_slug) return;
    router.push(`/product/${item.product_slug}`);
  };

  const onRowClick = () => {
    if (unavailable) return;
    onToggle();
  };

  const openFromLink = (event: { stopPropagation: () => void }) => {
    event.stopPropagation();
    openProduct();
  };

  const warmProduct = () => {
    if (!canOpen || !item.product_slug) return;
    if (coverPayload || src) warmProductHeroImages([coverPayload ?? src]);
    prefetchProductIntent(item.product_slug, {
      coverMedia: coverPayload ?? undefined,
      coverUrl: src || undefined,
      prefetchRoute: (href) => router.prefetch(href, "intent"),
      includeRelated: false,
    });
  };

  return (
    <article
      className={cn(
        "py-3",
        unavailable && "opacity-45",
        commerceLocked && COMMERCE_LOCKED_CLASS,
        !unavailable && "cursor-pointer",
      )}
      onPointerEnter={warmProduct}
      onTouchStart={warmProduct}
      onFocus={warmProduct}
      onClick={onRowClick}
    >
      <div className="flex gap-3.5 pl-3">
        <div className="shrink-0 self-center" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
          <CheckboxButton checked={selected} aria-label={t.selectItem} disabled={unavailable} onClick={onToggle} />
        </div>
        <div className="relative w-[5.25rem] shrink-0 cursor-pointer" onClick={openFromLink}>
          <ProductImage
            cover={coverPayload ?? undefined}
            alt={displayName}
            preset="cart"
            sizes="84px"
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col py-1 pr-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1 py-1">
              <p className="cursor-pointer font-display text-[15px] font-bold leading-snug tracking-price text-ink" onClick={openFromLink}>
                {price}
              </p>
              <h2 className="cursor-pointer font-sans text-[13px] font-medium leading-snug tracking-body text-muted sm:text-[14px]" onClick={openFromLink}>
                {displayName}
              </h2>
              {unavailable ? (
                <p className="font-sans text-[11px] font-normal tracking-meta text-muted">
                  {t.cartItemNoLongerAvailable}
                </p>
              ) : null}
              {details ? (
                <ul className="space-y-0.5 pt-0.5">
                  <li className="font-sans text-[12px] font-normal tracking-meta text-muted">{details}</li>
                </ul>
              ) : null}
            </div>
          </div>

        </div>
        <div
          className="flex shrink-0 flex-col items-end justify-between gap-2 self-stretch pr-1"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            aria-label={t.cartDelete}
            className="inline-flex h-8 w-8 items-center justify-center rounded-control border-0 bg-transparent text-[var(--danger)] transition-colors"
            onClick={onDelete}
          >
            <Trash weight="bold" size={18} />
          </button>
          {!unavailable ? (
            <QuantityStepper
              value={item.quantity}
              min={0}
              max={item.available}
              trashAtOne={false}
              onChange={onQuantity}
            />
          ) : null}
        </div>
      </div>
    </article>
  );
}
