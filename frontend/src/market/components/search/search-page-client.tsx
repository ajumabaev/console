"use client";

import { useSearchParams } from "next/navigation";

import { SearchPageLoading } from "@/market/components/search/search-page-loading";
import { SearchView } from "@/market/components/search/search-view";
import { apiFetch } from "@/market/lib/api";
import type { CatalogNav, ProductList } from "@/market/lib/catalog";
import { useCachedQuery } from "@/market/lib/hooks/use-cached-query";
import { CATALOG_PAGE_SIZE } from "@/market/lib/catalog-constants";
import { peekQueryCache } from "@/market/lib/query-cache";
import { MOST_DESIRED_COUNT } from "@/market/lib/search-constants";
import type { SearchMeta } from "@/market/lib/search-types";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { useDisplayCurrency } from "@/market/lib/use-display-currency";

const EMPTY_META: SearchMeta = { trending: [], colors: [], sizes: [] };
const EMPTY_LIST: ProductList = { items: [], page: 1, page_size: CATALOG_PAGE_SIZE, total: 0 };

/**
 * SPA search — seeds from warm cache; skeleton only when desired list is cold.
 */
export function SearchPageClient() {
  const { locale } = useClientLocale();
  const { currency } = useDisplayCurrency();
  const searchParams = useSearchParams();
  const initialQuery = (searchParams.get("q") || "").trim();

  const desiredKey = `search:${locale}:newest`;
  const cachedDesired = peekQueryCache<{ items: ProductList["items"]; total: number; page?: number }>(desiredKey);

  const { data: nav, loading: navLoading } = useCachedQuery<CatalogNav>(
    `nav:${locale}`,
    () => apiFetch<CatalogNav>("/catalog/nav"),
    { revalidate: "on-invalidate" },
  );

  const { data: meta, loading: metaLoading } = useCachedQuery<SearchMeta>(
    `search:meta:${locale}`,
    () => apiFetch<SearchMeta>("/catalog/search-meta"),
    { revalidate: "on-invalidate" },
  );

  const cold = !cachedDesired && !nav && (navLoading || metaLoading);
  if (cold) {
    return <SearchPageLoading />;
  }

  const initial: ProductList = cachedDesired
    ? {
        items: (cachedDesired.items ?? []).slice(0, MOST_DESIRED_COUNT),
        total: Math.min(Number(cachedDesired.total) || 0, MOST_DESIRED_COUNT),
        page: cachedDesired.page || 1,
        page_size: MOST_DESIRED_COUNT,
      }
    : EMPTY_LIST;

  return (
    <SearchView
      initialQuery={initialQuery}
      categories={nav?.categories ?? []}
      currency={currency}
      initial={initial}
      meta={meta ?? EMPTY_META}
    />
  );
}
