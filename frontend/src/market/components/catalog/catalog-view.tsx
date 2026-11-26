"use client";

import { Package } from "@phosphor-icons/react";
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

import { ProductCard } from "@/market/components/catalog/product-card";
import { EmptyState } from "@/market/components/ui/empty-state";
import { QueryErrorView } from "@/market/components/ui/query-error-view";
import { InfiniteScrollAnchor } from "@/market/components/ui/infinite-scroll-anchor";
import { LocalizedLink, useLocalizedRouter } from "@/market/components/ui/localized-link";
import { ProductCardSkeleton } from "@/market/components/ui/skeleton";
import { PaginationSpinner } from "@/market/components/ui/spinner";
import { apiFetch } from "@/market/lib/api";
import { cn } from "@/market/lib/cn";
import { mediaUrl, type NavCategory, type ProductCard as ProductCardData, type ProductList } from "@/market/lib/catalog";
import { useInfinitePagedQuery } from "@/market/lib/hooks/use-infinite-paged-query";
import { dictionaries } from "@/market/lib/i18n";
import { catalogProductsPath } from "@/market/lib/catalog-paths";
import { CATALOG_PAGE_SIZE } from "@/market/lib/catalog-constants";
import { prefetchProductIntent } from "@/market/lib/prefetch-product";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { trackCategoryView } from "@/market/lib/analytics";
import { shouldPrefetchStorefrontRoutes } from "@/market/lib/mobile-webview";
import { warmRouteData } from "@/market/lib/warm-app-data";

function cacheKey(locale: string, slug: string | null) {
  return `catalog:products:${locale}:${slug || "all"}`;
}

export function CatalogView({
  categories,
  categorySlug,
  currency,
  initial,
}: {
  categories: NavCategory[];
  categorySlug: string | null;
  currency: string;
  initial: ProductList;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const router = useLocalizedRouter();
  const key = cacheKey(locale, categorySlug);
  const chipsRef = useRef<HTMLElement>(null);
  const routePrefetch = shouldPrefetchStorefrontRoutes();

  const fetchPage = useCallback(
    async (page: number, pageSize: number) => {
      const data = await apiFetch<ProductList>(catalogProductsPath(page, pageSize, categorySlug));
      return { items: data.items ?? [], total: Number(data.total) || 0 };
    },
    [categorySlug],
  );

  const { items, loading, loadingMore, hasMore, sentinelRef, error, reload } =
    useInfinitePagedQuery<ProductCardData>({
    key,
    pageSize: CATALOG_PAGE_SIZE,
    staleMs: 60_000,
    refetchOnMount: initial.items.length === 0,
    initialData:
      initial.items.length > 0 || Number(initial.total) > 0
        ? { items: initial.items, total: initial.total, page: initial.page || 1 }
        : undefined,
    fetchPage,
    getItemId: (product) => product.slug,
  });

  const chips = [{ slug: null as string | null, name: t.viewAll }, ...categories.map((cat) => ({ slug: cat.slug, name: cat.name }))];
  /** Chips only make sense with a real choice — hide until at least two categories. */
  const showCategoryChips = categories.length >= 2;
  const showSkeleton = loading && items.length === 0;
  const showQueryError = Boolean(error) && items.length === 0 && !loading;

  useEffect(() => {
    if (!categorySlug) return;
    trackCategoryView(
      categorySlug,
      typeof window !== "undefined" ? window.location.pathname : undefined,
    );
  }, [categorySlug]);

  // Eager-warm first fold only; IO + hover cover the rest (avoids scroll freezes).
  useEffect(() => {
    if (items.length === 0) return;
    for (const product of items.slice(0, 4)) {
      prefetchProductIntent(product.slug, {
        coverMedia: product.cover,
        coverUrl: mediaUrl(product.cover) || undefined,
        prefetchRoute: routePrefetch ? (href) => router.prefetch(href) : undefined,
        includeRelated: false,
      });
    }
  }, [items, router]);

  useLayoutEffect(() => {
    if (!showCategoryChips) return;
    const nav = chipsRef.current;
    if (!nav) return;
    const chip = nav.querySelector<HTMLElement>("[data-catalog-chip-active]");
    if (!chip) return;
    const navRect = nav.getBoundingClientRect();
    const chipRect = chip.getBoundingClientRect();
    const left = nav.scrollLeft + (chipRect.left - navRect.left) - (nav.clientWidth - chipRect.width) / 2;
    nav.scrollTo({ left: Math.max(0, left), behavior: "instant" });
  }, [categorySlug, chips.length, showCategoryChips]);

  if (showQueryError) {
    return (
      <QueryErrorView
        error={error}
        onRetry={() => {
          void reload();
        }}
      />
    );
  }

  return (
    <main className="flex min-h-[var(--app-height)] flex-col bg-cream pt-[calc(env(safe-area-inset-top,0px)+var(--tg-safe-top,0px))]">
      {showCategoryChips ? (
        <div className="shrink-0 bg-cream">
          <nav
            ref={chipsRef}
            className="catalog-chips site-wrap flex flex-nowrap items-center gap-2.5 overflow-x-auto py-4"
            aria-label={t.shopByCategory}
          >
            {chips.map((chip) => {
              const href = chip.slug ? `/catalog/${chip.slug}` : "/";
              const isAll = chip.slug === null;
              const active = chip.slug === categorySlug;
              return (
                <LocalizedLink
                  key={chip.slug ?? "all"}
                  href={href}
                  prefetch
                  data-catalog-chip-active={active ? "" : undefined}
                  onPointerEnter={() => warmRouteData(href, { locale })}
                  onFocus={() => warmRouteData(href, { locale })}
                  className={cn(
                    "inline-flex shrink-0 items-center justify-center rounded-full border px-3.5 py-2.5",
                    "font-sans text-[11px] font-medium tracking-wide whitespace-nowrap no-underline transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/35",
                    isAll
                      ? active
                        ? "border-ink bg-ink text-[var(--on-cta)] hover:bg-ink"
                        : "border-ink/25 bg-transparent font-semibold text-ink hover:border-ink/40 hover:bg-stone"
                      : active
                        ? "border-gold/35 bg-gold-muted text-ink"
                        : "border-ink/10 bg-surface text-muted hover:border-ink/20 hover:bg-stone hover:text-ink",
                  )}
                >
                  {chip.name}
                </LocalizedLink>
              );
            })}
          </nav>
        </div>
      ) : null}

      <div className="site-wrap relative flex min-h-0 flex-1 flex-col pt-6 pb-10">
        {showSkeleton ? (
          <div className="grid grid-cols-2 gap-x-3 gap-y-8">
            {Array.from({ length: 6 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState fill icon={<Package size={34} weight="duotone" />} description={t.catalogEmpty} />
        ) : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-8">
            {items.map((product) => (
              <ProductCard key={product.slug} product={product} currency={currency} />
            ))}
          </div>
        )}
        {loadingMore ? (
          <div className="flex justify-center py-12" aria-busy aria-label="Loading more">
            <PaginationSpinner />
          </div>
        ) : null}
        <InfiniteScrollAnchor ref={sentinelRef} active={hasMore && !showSkeleton} />
      </div>
    </main>
  );
}
