"use client";

import { MagnifyingGlass, Package, X } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";

import { ProductCard } from "@/market/components/catalog/product-card";
import { SearchRefineDrawer } from "@/market/components/search/search-refine-drawer";
import { EmptyState } from "@/market/components/ui/empty-state";
import { QueryErrorView } from "@/market/components/ui/query-error-view";
import { InfiniteScrollAnchor } from "@/market/components/ui/infinite-scroll-anchor";
import { PaginationSpinner } from "@/market/components/ui/spinner";
import { SearchResultsSkeleton } from "@/market/components/ui/skeleton";
import { enqueueAnalytics } from "@/market/lib/analytics";
import { apiFetch } from "@/market/lib/api";
import type { NavCategory, ProductCard as ProductCardData, ProductList } from "@/market/lib/catalog";
import { cn } from "@/market/lib/cn";
import { useInfinitePagedQuery } from "@/market/lib/hooks/use-infinite-paged-query";
import { dictionaries, cartItemsLabel } from "@/market/lib/i18n";
import { CATALOG_PAGE_SIZE } from "@/market/lib/catalog-constants";
import { MOST_DESIRED_COUNT } from "@/market/lib/search-constants";
import { searchProductsPath } from "@/market/lib/search-paths";
import type { SearchMeta, SearchSort } from "@/market/lib/search-types";
import { useClientLocale } from "@/market/lib/use-client-locale";

export function SearchView({
  initialQuery,
  categories,
  currency,
  initial,
  meta,
}: {
  initialQuery: string;
  categories: NavCategory[];
  currency: string;
  initial: ProductList;
  meta: SearchMeta;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const inputRef = useRef<HTMLInputElement>(null);

  const [draft, setDraft] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery.trim());
  const [sort, setSort] = useState<SearchSort>("newest");
  const [pickedCategories, setPickedCategories] = useState<string[]>([]);
  const [colors, setColors] = useState<string[]>([]);
  const [sizes, setSizes] = useState<string[]>([]);
  const [inStock, setInStock] = useState(false);
  const [refineOpen, setRefineOpen] = useState(false);

  const searching = query.length > 0;
  const filled = draft.length > 0;
  const matchesInitial =
    (!searching && !initialQuery) ||
    (searching &&
      query === initialQuery.trim() &&
      sort === "newest" &&
      pickedCategories.length === 0 &&
      colors.length === 0 &&
      sizes.length === 0 &&
      !inStock);

  const commitQuery = useCallback((value: string) => {
    const next = value.trim();
    setDraft(value);
    setQuery(next);
  }, []);

  useEffect(() => {
    if (!query) return;
    enqueueAnalytics({ type: "search", path: "/search", meta: { q: query.slice(0, 80) } });
  }, [query]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (!url.pathname.includes("/search")) return;
    if (query) url.searchParams.set("q", query);
    else url.searchParams.delete("q");
    const next = `${url.pathname}${url.search}`;
    if (`${window.location.pathname}${window.location.search}` !== next) {
      window.history.replaceState(window.history.state, "", next);
    }
  }, [query]);

  useEffect(() => {
    if (searching) return;
    setSort("newest");
    setPickedCategories([]);
    setColors([]);
    setSizes([]);
    setInStock(false);
  }, [searching]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const key = searching
    ? `search:${locale}:${query}:${sort}:${pickedCategories.join(",")}:${colors.join(",")}:${sizes.join(",")}:${inStock ? 1 : 0}`
    : `search:${locale}:newest`;

  const fetchPage = useCallback(
    async (page: number, pageSize: number) => {
      const data = await apiFetch<ProductList>(
        searchProductsPath({
          page,
          pageSize,
          q: searching ? query : undefined,
          sort: searching ? sort : "newest",
          category: searching && pickedCategories.length ? pickedCategories.join(",") : undefined,
          color: searching && colors.length ? colors.join(",") : undefined,
          size: searching && sizes.length ? sizes.join(",") : undefined,
          inStock: searching ? inStock : undefined,
        }),
      );
      return { items: data.items ?? [], total: Number(data.total) || 0 };
    },
    [pickedCategories, colors, inStock, query, searching, sizes, sort],
  );

  const { items, total, loading, loadingMore, hasMore, sentinelRef, error, reload } =
    useInfinitePagedQuery<ProductCardData>({
    key,
    pageSize: searching ? CATALOG_PAGE_SIZE : MOST_DESIRED_COUNT,
    loadMoreEnabled: searching,
    staleMs: 60_000,
    refetchOnMount: !matchesInitial || initial.items.length === 0,
    initialData:
      matchesInitial && initial.items.length > 0
        ? {
            items: searching ? initial.items : initial.items.slice(0, MOST_DESIRED_COUNT),
            total: searching ? initial.total : Math.min(initial.total, MOST_DESIRED_COUNT),
            page: initial.page || 1,
          }
        : undefined,
    fetchPage,
    getItemId: (product) => product.slug,
  });

  const desiredItems = searching ? items : items.slice(0, MOST_DESIRED_COUNT);
  const showSkeleton = loading && desiredItems.length === 0;
  const showQueryError = Boolean(error) && desiredItems.length === 0 && !loading;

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
    <>
      <main
        className="flex min-h-dvh flex-col bg-cream pb-8"
        style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + var(--tg-safe-top, 0px))" }}
      >
        <div className="site-wrap shrink-0 pt-4">
          <form
            className="relative"
            onSubmit={(event) => {
              event.preventDefault();
              commitQuery(draft);
              inputRef.current?.blur();
            }}
          >
            <MagnifyingGlass
              weight="regular"
              size={18}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              ref={inputRef}
              id="search-field"
              type="search"
              enterKeyHint="search"
              inputMode="search"
              value={draft}
              placeholder={t.searchPlaceholder}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-label={t.searchPlaceholder}
              className={cn(
                "h-12 w-full appearance-none rounded-full border-0 bg-[var(--card-bg)] px-11 py-0 sb-elev-card",
                "font-sans text-[14px] font-normal tracking-body text-ink outline-none",
                "placeholder:text-muted",
                "focus-visible:ring-2 focus-visible:ring-gold/35",
                filled ? "pr-11" : "pr-4",
              )}
              onChange={(event) => setDraft(event.target.value)}
            />
            {filled ? (
              <button
                type="button"
                aria-label={t.closeDrawer}
                className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted  "
                onClick={() => {
                  commitQuery("");
                  inputRef.current?.focus();
                }}
              >
                <X weight="bold" size={16} />
              </button>
            ) : null}
          </form>
        </div>

        {showSkeleton ? (
          <SearchResultsSkeleton mode={searching ? "results" : "desired"} />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            {searching ? (
              <div className="site-wrap mt-8 flex shrink-0 items-center justify-between gap-6">
                <p className="min-w-0 font-sans text-[15px] font-medium leading-relaxed tracking-cta text-muted sm:text-[15px]">
                  {(() => {
                    const label = cartItemsLabel(t, locale, total);
                    const match = label.match(/^(\S+)([\s\S]*)$/);
                    if (!match) return label;
                    return (
                      <>
                        <span className="font-display font-bold text-ink">{match[1]}</span>
                        {match[2]}
                      </>
                    );
                  })()}
                </p>
                <button
                  type="button"
                  className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[var(--card-bg)] px-4 py-2.5 font-sans text-[13px] font-medium tracking-cta text-muted transition-colors sm:text-[14px] sb-elev-card"
                  onClick={() => setRefineOpen(true)}
                >
                  <FilterSlidersIcon />
                  {t.filter}
                </button>
              </div>
            ) : (
              <h1 className="site-wrap mt-10 shrink-0 font-display text-[1.1rem] font-bold leading-tight tracking-display text-ink">
                {t.mostDesired}
              </h1>
            )}

            <div
              className={cn(
                "site-wrap relative flex min-h-0 flex-1 flex-col pb-10",
                searching ? "pt-8" : "pt-6",
              )}
            >
              {desiredItems.length === 0 ? (
                <EmptyState
                  fill
                  icon={<Package size={34} weight="duotone" />}
                  description={searching ? t.searchEmpty : t.catalogEmpty}
                />
              ) : (
                <div className="grid grid-cols-2 gap-x-3 gap-y-3">
                  {desiredItems.map((product) => (
                    <ProductCard key={product.slug} product={product} currency={currency} />
                  ))}
                </div>
              )}
              {searching && loadingMore ? (
                <div className="flex justify-center py-12" aria-busy aria-label="Loading more">
                  <PaginationSpinner />
                </div>
              ) : null}
              <InfiniteScrollAnchor ref={sentinelRef} active={searching && hasMore && !showSkeleton} />
            </div>
          </div>
        )}
      </main>

      <SearchRefineDrawer
        open={refineOpen}
        onClose={() => setRefineOpen(false)}
        value={{ sort, categories: pickedCategories, colors, sizes, inStock }}
        categories={categories}
        colors={meta.colors}
        colorLabels={meta.color_labels || {}}
        sizes={meta.sizes}
        onApply={(next) => {
          setSort(next.sort);
          setPickedCategories(next.categories);
          setColors(next.colors);
          setSizes(next.sizes);
          setInStock(next.inStock);
        }}
      />
    </>
  );
}

/** Three horizontal tracks with knobs — stroke icon so every track stays visible at 18px. */
function FilterSlidersIcon() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" aria-hidden>
      <path d="M3 6h10M17 6h4" />
      <circle cx="15" cy="6" r="2" />
      <path d="M3 12h4M11 12h10" />
      <circle cx="9" cy="12" r="2" />
      <path d="M3 18h12M19 18h2" />
      <circle cx="17" cy="18" r="2" />
    </svg>
  );
}