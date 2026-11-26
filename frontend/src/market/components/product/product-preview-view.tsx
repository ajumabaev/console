"use client";

import { useMemo } from "react";

import { ProductGalleryCarousel } from "@/market/components/product/product-gallery-carousel";
import { Skeleton } from "@/market/components/ui/skeleton";
import type { ProductCard, ProductDetail } from "@/market/lib/catalog";
import { productListPrice } from "@/market/lib/money";
import { productGallery } from "@/market/lib/product";
import { useDisplayCurrency } from "@/market/lib/use-display-currency";

/**
 * First paint of a product opened from a list card: cover, price and title are already known,
 * so only the sections that still need the detail request (options, description, accordions)
 * show skeleton bars. Same layout/classes as `ProductDetailView` → no layout jump on swap.
 */
export function ProductPreviewView({ card }: { card: ProductCard }) {
  const { formatPrice } = useDisplayCurrency();
  const { amount, currency } = productListPrice(card);
  const shots = useMemo(
    () => productGallery({ ...card, images: [] } as unknown as ProductDetail),
    [card],
  );

  return (
    <main
      className="flex min-h-dvh flex-col bg-stone"
      style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + var(--tg-safe-top, 0px))" }}
    >
      <section className="rounded-b-card bg-cream">
        <div>
          <ProductGalleryCarousel shots={shots} productSlug={card.slug} onOpen={() => undefined} />
        </div>
        <div className="flex flex-col px-6 py-12">
          <div className="mx-auto w-full max-w-[34rem]">
            {amount && amount !== "0" ? (
              <p className="text-balance font-display text-[1.5rem] font-extrabold leading-tight tracking-tight text-ink">
                {formatPrice(amount, currency)}
              </p>
            ) : null}
            <h1 className="mt-3 font-sans text-[13px] font-normal tracking-wide text-muted">
              {card.name}
            </h1>

            <div className="mt-10" aria-hidden>
              <Skeleton className="mb-4 h-[11px] w-14" />
              <div className="flex flex-wrap gap-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-6 w-6 shrink-0 rounded-full" />
                ))}
              </div>
            </div>

            <div className="mt-10 space-y-2.5" aria-hidden>
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
