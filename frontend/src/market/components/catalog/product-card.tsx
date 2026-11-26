"use client";

import { useEffect, useRef } from "react";

import { ProductImage } from "@/market/components/media/product-image";
import { LocalizedLink, useLocalizedRouter } from "@/market/components/ui/localized-link";
import { ProductCardSkeleton } from "@/market/components/ui/skeleton";
import { mediaUrl, type ProductCard as ProductCardData } from "@/market/lib/catalog";
import { shouldPrefetchAllRoutes } from "@/market/lib/mobile-webview";
import { observeProductPrefetch, prefetchProductIntent, warmProductHeroImages } from "@/market/lib/prefetch-product";
import { productListPrice } from "@/market/lib/money";
import { rememberProductPreview } from "@/market/lib/product-preview";
import { useDisplayCurrency } from "@/market/lib/use-display-currency";

export function ProductCard({
  product,
  currency: _currency,
}: {
  product: ProductCardData;
  /** @deprecated Prefer profile/guest display currency via useDisplayCurrency. */
  currency?: string;
}) {
  const { formatPrice } = useDisplayCurrency();
  const { amount, currency: priceCurrency } = productListPrice(product);
  const router = useLocalizedRouter();
  const routePrefetch = shouldPrefetchAllRoutes();
  const rootRef = useRef<HTMLElement>(null);
  const cover = product.cover;
  const warmedRef = useRef(false);

  const warmHero = () => {
    if (cover) warmProductHeroImages([cover]);
  };

  const warmIntent = (includeRelated: boolean) => {
    warmHero();
    rememberProductPreview(product);
    if (warmedRef.current) return;
    warmedRef.current = true;
    prefetchProductIntent(product.slug, {
      coverUrl: mediaUrl(cover) || undefined,
      coverMedia: cover || undefined,
      // Scheduler decides: tap/hover → immediate, viewport → idle queue (browsers only).
      prefetchRoute: (href) => router.prefetch(href, includeRelated ? "intent" : "card"),
      includeRelated: routePrefetch ? includeRelated : false,
    });
  };

  // Viewport: light warm (no related). Hover/tap: hero + full intent.
  useEffect(() => {
    warmedRef.current = false;
    return observeProductPrefetch(rootRef.current, () => warmIntent(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- warm once per slug mount
  }, [product.slug]);

  return (
    <article
      ref={rootRef}
      className="min-w-0 rounded-[1.4rem] bg-[var(--card-bg)] p-2 sb-elev-card"
      onPointerEnter={() => warmIntent(true)}
      onFocus={() => warmIntent(true)}
      onTouchStart={() => warmIntent(true)}
    >
      <LocalizedLink
        href={`/product/${product.slug}`}
        className="block min-w-0"
      >
        <ProductImage
          cover={cover ?? undefined}
          alt={product.name}
          preset="card"
          sizes="(min-width: 768px) 30vw, 50vw"
          quality={75}
        />
        <div className="space-y-1 px-3 pb-3 pt-3 text-left sm:space-y-1.5 sm:px-4 sm:pb-4 sm:pt-4">
          {amount !== "0" ? (
            <p className="font-display text-[15px] font-bold leading-snug tracking-price text-ink sm:text-[16px]">
              {formatPrice(amount, priceCurrency)}
            </p>
          ) : null}
          <h3 className="font-sans text-[13px] font-medium tracking-body text-muted sm:text-[14px]">
            {product.name}
          </h3>
        </div>
      </LocalizedLink>
    </article>
  );
}

export { ProductCardSkeleton };
