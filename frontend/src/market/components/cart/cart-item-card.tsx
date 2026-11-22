"use client";

import { Trash } from "@phosphor-icons/react";

import { Cover } from "@/market/components/media/cover";
import { QuantityStepper } from "@/market/components/cart/quantity-stepper";
import { CheckboxButton } from "@/market/components/ui/checkbox";
import { useLocalizedRouter } from "@/market/components/ui/localized-link";
import type { CartItem } from "@/market/lib/cart";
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
  showDivider = true,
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
  showDivider?: boolean;
  commerceLocked?: boolean;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const router = useLocalizedRouter();
  const { formatPrice } = useDisplayCurrency();
  const unavailable = Boolean(item.unavailable);
  const src = mediaUrl(item.cover ?? undefined);
  const details = formatLineItemOptions(item.options_display, item.options, locale);
  const price = formatPrice(item.line_total ?? item.line_total_usd, _currency);
  const canOpen = Boolean(item.product_slug) && !unavailable;

  const openProduct = () => {
    if (!canOpen || !item.product_slug) return;
    router.push(`/product/${item.product_slug}`);
  };

  const warmProduct = () => {
    if (!canOpen || !item.product_slug) return;
    if (src) warmProductHeroImages([src]);
    prefetchProductIntent(item.product_slug, {
      coverUrl: src || undefined,
      prefetchRoute: (href) => router.prefetch(href),
    });
  };

  return (
    <article
      className={cn(
        "py-5",
        showDivider && "border-b border-ink/10",
        unavailable && "opacity-45",
        commerceLocked && COMMERCE_LOCKED_CLASS,
        canOpen && "cursor-pointer",
      )}
      onPointerEnter={warmProduct}
      onTouchStart={warmProduct}
      onFocus={warmProduct}
      onClick={openProduct}
    >
      <div className="flex gap-3.5">
        <div className="relative w-[5.25rem] shrink-0">
          <div className="relative aspect-square overflow-hidden rounded-card bg-stone">
            {src ? (
              <Cover src={src} alt={item.name} sizes="84px" />
            ) : (
              <div className="h-full w-full bg-stone" />
            )}
          </div>
          <div
            className="absolute left-1.5 top-1.5 z-10"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
          >
            <CheckboxButton
              checked={selected}
              aria-label={t.selectItem}
              disabled={unavailable}
              onClick={onToggle}
              className="drop-shadow-sm"
            />
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1 py-1">
              <p className="font-display text-[15px] font-bold leading-snug tracking-tight text-ink">
                {price}
              </p>
              <h2 className="font-sans text-[13px] font-medium leading-snug tracking-wide text-muted">
                {item.name}
              </h2>
              {unavailable ? (
                <p className="font-sans text-[12px] font-normal tracking-wide text-muted">{t.outOfStock}</p>
              ) : null}
              {details ? (
                <ul className="space-y-0.5 pt-0.5">
                  <li className="font-sans text-[12px] font-normal tracking-wide text-muted">{details}</li>
                </ul>
              ) : null}
            </div>
            <div
              className="shrink-0"
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                aria-label={t.cartDelete}
                className="inline-flex h-8 w-8 items-center justify-center rounded-control border-0 bg-transparent text-[var(--danger)] transition-colors hover:bg-[color-mix(in_srgb,var(--danger)_10%,transparent)]"
                onClick={onDelete}
              >
                <Trash weight="bold" size={18} />
              </button>
            </div>
          </div>

          {!unavailable ? (
            <div
              className="mt-auto flex justify-end pt-3"
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
            >
              <QuantityStepper
                value={item.quantity}
                min={0}
                max={item.available}
                trashAtOne={false}
                onChange={onQuantity}
              />
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}
