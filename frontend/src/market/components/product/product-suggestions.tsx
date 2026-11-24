"use client";

import { Gift, Package } from "@phosphor-icons/react";
import { useEffect, useMemo, useState } from "react";

import { ProductCard, ProductCardSkeleton } from "@/market/components/catalog/product-card";
import { EmptyState } from "@/market/components/ui/empty-state";
import { apiFetch } from "@/market/lib/api";
import type { ProductCard as ProductCardData } from "@/market/lib/catalog";
import { cn } from "@/market/lib/cn";
import { useCachedQuery } from "@/market/lib/hooks/use-cached-query";
import { dictionaries } from "@/market/lib/i18n";
import { RELATED_PAGE_SIZE } from "@/market/lib/product-constants";
import { readViewedSlugs, rememberViewedSlug } from "@/market/lib/recently-viewed";
import { useClientLocale } from "@/market/lib/use-client-locale";

type Rail = "recommended" | "viewed";

export function ProductSuggestions({
  currentSlug,
  recommended,
  currency,
}: {
  currentSlug: string;
  recommended: ProductCardData[];
  currency: string;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const [rail, setRail] = useState<Rail>("recommended");

  useEffect(() => {
    rememberViewedSlug(currentSlug);
  }, [currentSlug]);

  // Re-read storage when opening the rail so the list includes products viewed this session.
  const viewedKey = useMemo(() => {
    if (rail !== "viewed") return null;
    const slugs = readViewedSlugs().filter((slug) => slug !== currentSlug).slice(0, RELATED_PAGE_SIZE);
    if (!slugs.length) return null;
    return `viewed:${locale}:${slugs.join(",")}`;
  }, [currentSlug, locale, rail]);

  const { data: viewedData, loading: loadingViewed } = useCachedQuery(
    viewedKey,
    async () => {
      const slugs = readViewedSlugs().filter((slug) => slug !== currentSlug).slice(0, RELATED_PAGE_SIZE);
      if (!slugs.length) return [] as ProductCardData[];
      const params = new URLSearchParams({
        slugs: slugs.join(","),
        limit: String(RELATED_PAGE_SIZE),
      });
      const data = await apiFetch<{ items: ProductCardData[] }>(`/catalog/products/by-slugs?${params}`);
      return data.items ?? [];
    },
    { staleMs: 60_000, enabled: rail === "viewed" && !!viewedKey },
  );

  const chips: { id: Rail; name: string }[] = [
    { id: "recommended", name: t.recommendedForYou },
    { id: "viewed", name: t.recentlyViewed },
  ];

  const viewed = viewedData ?? [];
  const items = (rail === "recommended" ? recommended : viewed).slice(0, RELATED_PAGE_SIZE);
  const showSkeleton = rail === "viewed" && loadingViewed && items.length === 0;
  const emptyText = rail === "viewed" ? t.recentlyViewedEmpty : t.catalogEmpty;

  return (
    <section className="flex flex-1 flex-col rounded-t-card bg-cream pb-8">
      <nav role="tablist" aria-label={t.recommendedForYou}>
        <div className="flex w-full items-stretch border-b border-ink/10">
          {chips.map((chip) => {
            const active = chip.id === rail;
            return (
              <button
                key={chip.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={cn(
                  "flex h-11 flex-1 items-center justify-center border-b-2 bg-transparent px-2 font-sans text-[13px] font-normal tracking-wide",
                  active ? "border-ink text-ink" : "border-transparent text-muted",
                )}
                onClick={() => setRail(chip.id)}
              >
                {chip.name}
              </button>
            );
          })}
        </div>
      </nav>

      <div className="site-wrap relative flex min-h-0 flex-1 flex-col pt-6 pb-10">
        {showSkeleton ? (
          <div className="grid grid-cols-2 gap-x-3 gap-y-8">
            {Array.from({ length: Math.min(RELATED_PAGE_SIZE, 4) }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            fill
            icon={
              rail === "viewed" ? (
                <Package size={34} weight="duotone" />
              ) : (
                <Gift size={34} weight="duotone" />
              )
            }
            description={emptyText}
          />
        ) : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-8">
            {items.map((product) => (
              <ProductCard key={product.slug} product={product} currency={currency} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
