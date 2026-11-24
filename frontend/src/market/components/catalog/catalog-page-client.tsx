"use client";

import { notFound } from "next/navigation";

import { CatalogView } from "@/market/components/catalog/catalog-view";
import { QueryErrorView } from "@/market/components/ui/query-error-view";
import { HomeEmpty } from "@/market/components/home/home-empty";
import { CatalogPageSkeleton, HomePageSkeleton } from "@/market/components/ui/skeleton";
import { apiFetch } from "@/market/lib/api";
import type { CatalogNav, ProductList } from "@/market/lib/catalog";
import { useCachedQuery } from "@/market/lib/hooks/use-cached-query";
import { catalogProductsPath } from "@/market/lib/catalog-paths";
import { CATALOG_PAGE_SIZE } from "@/market/lib/catalog-constants";
import { peekQueryCache } from "@/market/lib/query-cache";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { useDisplayCurrency } from "@/market/lib/use-display-currency";

function catalogListKey(locale: string, slug: string | null) {
  return `catalog:products:${locale}:${slug || "all"}`;
}

/**
 * SPA catalog/home — paints from warm/query cache; full-page skeleton only on cold miss.
 */
export function CatalogPageClient({ categorySlug }: { categorySlug: string | null }) {
  const { locale } = useClientLocale();
  const { currency } = useDisplayCurrency();
  const listKey = catalogListKey(locale, categorySlug);
  const cachedList = peekQueryCache<{ items: ProductList["items"]; total: number; page?: number }>(listKey);

  const { data: nav, loading: navLoading, error: navError } = useCachedQuery<CatalogNav>(
    `nav:${locale}`,
    () => apiFetch<CatalogNav>("/catalog/nav"),
    { revalidate: "on-invalidate" },
  );

  const categories = nav?.categories ?? [];

  if (categorySlug && nav && !categories.some((cat) => cat.slug === categorySlug)) {
    notFound();
  }

  const initial: ProductList = cachedList
    ? {
        items: cachedList.items ?? [],
        total: Number(cachedList.total) || 0,
        page: cachedList.page || 1,
        page_size: CATALOG_PAGE_SIZE,
      }
    : { items: [], page: 1, page_size: CATALOG_PAGE_SIZE, total: 0 };

  const cold = !cachedList && !nav && navLoading;
  if (navError && !nav && !cachedList) {
    return <QueryErrorView error={navError} />;
  }

  if (cold) {
    return categorySlug ? (
      <main
        className="bg-cream"
        style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + var(--tg-safe-top, 0px))" }}
      >
        <CatalogPageSkeleton />
      </main>
    ) : (
      <main
        className="bg-cream"
        style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + var(--tg-safe-top, 0px))" }}
      >
        <HomePageSkeleton />
      </main>
    );
  }

  const emptyKnown =
    Boolean(nav) &&
    categories.length === 0 &&
    (cachedList ? cachedList.total === 0 && (cachedList.items?.length ?? 0) === 0 : false);

  // After nav loads with zero categories and we already know products are empty.
  if (emptyKnown) {
    return (
      <main>
        <HomeEmpty locale={locale} />
      </main>
    );
  }

  return (
    <CatalogView
      categories={categories}
      categorySlug={categorySlug}
      currency={currency}
      initial={initial}
    />
  );
}

/** Prefetch helper shared with chips / warmRouteData. */
export function catalogProductsWarmPath(categorySlug: string | null) {
  return catalogProductsPath(1, CATALOG_PAGE_SIZE, categorySlug);
}
