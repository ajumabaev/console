"use client";

import { Check, Download, Plus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ConfirmModal } from "@/components/dashboard/confirm-modal";
import { DASHBOARD_NAV_ICONS } from "@/components/dashboard/dashboard-nav";
import {
  DashboardFilterTabs,
  DashboardToolbar,
  DashboardToolbarSearch,
} from "@/components/dashboard/dashboard-toolbar";
import { ExportModal } from "@/components/dashboard/export-modal";
import { FilterMenu } from "@/components/dashboard/filter-menu";
import { FloatingPageActions } from "@/components/dashboard/floating-page-actions";
import {
  RowActionsItem,
  RowActionsMenu,
} from "@/components/dashboard/row-actions-menu";
import {
  formatMobileCardTitle,
  MobileTableCard,
  MobileTableCardList,
  MobileTableDetailRow,
} from "@/components/dashboard/mobile-table-cards";
import { QueryError } from "@/components/dashboard/query-error";
import { TableEmptyState } from "@/components/dashboard/table-empty-state";
import { TablePagination } from "@/components/dashboard/table-pagination";
import { showToast } from "@/components/toast/toast-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useLocalizedRouter } from "@/components/ui/localized-link";
import { TableRowsSkeleton } from "@/components/ui/skeleton";
import { getExportModalCopy } from "@/content/dashboard/export";
import { getFilterCopy } from "@/content/dashboard/filters";
import type {
  ProductStatusKey,
  ProductTabKey,
  ProductsPageCopy,
} from "@/content/dashboard/products";
import {
  deleteProduct,
  fetchPlatformProductsList,
  fetchProductsList,
} from "@/lib/api-queries";
import { StoreScopeFilter } from "@/components/dashboard/store-scope-filter";
import { useIsPlatformAdmin } from "@/lib/dashboard-identity";
import { usePlatformStoreScope } from "@/lib/use-platform-store-scope";
import { cn } from "@/lib/cn";
import { mapProductRow, type ProductRow } from "@/lib/dashboard-mappers";
import { warmDashboardRoute } from "@/lib/warm-dashboard-data";
import type { ExportColumn, ExportRow } from "@/lib/export-download";
import { ProductCoverThumb } from "@/components/dashboard/product-cover-thumb";
import { formatEmptyCell, formatUzs } from "@/lib/format";
import {
  formatProductStock,
  isUnlimitedProductStock,
} from "@/lib/product-stock";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { formatShowingLabel, paginateItems } from "@/lib/pagination";
import { markQueryCacheStale, QUERY_KEYS } from "@/lib/query-cache";
import {
  PRODUCT_SORT_ORDER,
  type ProductSortKey,
} from "@/lib/table-filters";
import { useDashboardTab } from "@/lib/use-dashboard-tab";
import type { Locale } from "@/types/landing";

type ProductsViewProps = {
  copy: ProductsPageCopy;
  locale: Locale;
  initialTab?: string | null;
};

type MenuKey = "category" | "sort" | "store" | null;

type ConfirmState =
  | { kind: "one"; id: string }
  | { kind: "selected" }
  | null;

const TAB_ORDER = ["all", "inStock", "outOfStock", "archived"] as const satisfies readonly ProductTabKey[];

const statusTone: Record<ProductStatusKey, string> = {
  active: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  outOfStock: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
  archived: "bg-inset text-muted",
};

const StatusIcon = {
  active: Check,
  outOfStock: X,
  archived: X,
} as const;

function matchesTab(status: ProductStatusKey, stock: number, tab: ProductTabKey): boolean {
  if (tab === "all") return true;
  if (tab === "inStock") {
    return (
      status === "active" &&
      (isUnlimitedProductStock(stock) || stock > 0)
    );
  }
  if (tab === "outOfStock") {
    return !isUnlimitedProductStock(stock) && (status === "outOfStock" || stock === 0);
  }
  return status === "archived";
}

function ProductStockDisplay({
  stock,
  unlimitedLabel,
}: {
  stock: number;
  unlimitedLabel: string;
}) {
  if (isUnlimitedProductStock(stock)) {
    return (
      <span className="inline-flex min-h-7 items-center rounded-full bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] px-2.5 text-[11px] font-semibold text-accent">
        {unlimitedLabel}
      </span>
    );
  }
  return <span className="tabular-nums">{stock}</span>;
}

export function ProductsView({ copy, locale, initialTab }: ProductsViewProps) {
  const router = useLocalizedRouter();
  const isPlatformAdmin = useIsPlatformAdmin();
  const { storeId: platformStoreId } = usePlatformStoreScope();
  const productsKey = isPlatformAdmin
    ? `platform:products:${platformStoreId ?? "all"}`
    : QUERY_KEYS.products;
  const { data, loading, error, reload } = useCachedQuery(
    productsKey,
    () =>
      isPlatformAdmin
        ? fetchPlatformProductsList({
            store_id: platformStoreId ?? undefined,
            page: 1,
            page_size: 100,
          })
        : fetchProductsList(),
    { staleMs: 45_000, platformScope: isPlatformAdmin },
  );
  const filters = useMemo(() => getFilterCopy(locale), [locale]);
  const exportCopy = useMemo(() => getExportModalCopy(locale), [locale]);
  const [tab, setTab] = useDashboardTab(TAB_ORDER, "all", initialTab);
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState<ProductSortKey>("newest");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [deleting, setDeleting] = useState(false);

  const rows = useMemo<ProductRow[]>(
    () => (data?.items ?? []).map(mapProductRow),
    [data?.items],
  );

  const categories = useMemo(() => {
    const set = new Set(rows.map((row) => row.category).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const showCategoryFilter = categories.length >= 2 && rows.length >= 2;

  useEffect(() => {
    if (!showCategoryFilter && category !== "all") {
      setCategory("all");
    }
  }, [showCategoryFilter, category]);

  const categoryOptions = useMemo(
    () => [
      { value: "all", label: filters.categoryAll },
      ...categories.map((value) => ({ value, label: value })),
    ],
    [categories, filters.categoryAll],
  );

  const sortOptions = useMemo(
    () => PRODUCT_SORT_ORDER.map((value) => ({ value, label: filters.productSort[value] })),
    [filters.productSort],
  );

  const searched = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (category !== "all" && row.category !== category) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.sku.toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q)
      );
    });
  }, [rows, category, query]);

  const tabCounts = useMemo(() => {
    if (data?.tabs && category === "all" && !query.trim()) {
      return {
        all: data.tabs.all,
        inStock: data.tabs.in_stock,
        outOfStock: data.tabs.out_of_stock,
        archived: data.tabs.archived,
      };
    }
    return {
      all: searched.filter((row) => matchesTab(row.status, row.stock, "all")).length,
      inStock: searched.filter((row) => matchesTab(row.status, row.stock, "inStock")).length,
      outOfStock: searched.filter((row) =>
        matchesTab(row.status, row.stock, "outOfStock"),
      ).length,
      archived: searched.filter((row) => matchesTab(row.status, row.stock, "archived"))
        .length,
    };
  }, [category, data?.tabs, query, searched]);

  const filtered = useMemo(() => {
    const rows = searched.filter((row) => matchesTab(row.status, row.stock, tab));
    const indexed = rows.map((row, index) => ({ row, index }));
    indexed.sort((a, b) => {
      switch (sort) {
        case "nameAsc":
          return a.row.name.localeCompare(b.row.name);
        case "nameDesc":
          return b.row.name.localeCompare(a.row.name);
        case "priceAsc":
          return Number(a.row.price) - Number(b.row.price);
        case "priceDesc":
          return Number(b.row.price) - Number(a.row.price);
        case "stockDesc":
          return b.row.stock - a.row.stock;
        case "newest":
        default:
          return a.index - b.index;
      }
    });
    return indexed.map((item) => item.row);
  }, [searched, sort, tab]);

  useEffect(() => {
    setPage(1);
  }, [tab, query, category, sort]);

  const paged = useMemo(() => paginateItems(filtered, page), [filtered, page]);

  useEffect(() => {
    if (page !== paged.page) setPage(paged.page);
  }, [page, paged.page]);

  const allVisibleSelected =
    paged.items.length > 0 && paged.items.every((row) => selected.has(row.id));

  const selectedCount = selected.size;
  const showSelectionBar = selectedCount > 0;

  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const row of paged.items) next.delete(row.id);
      } else {
        for (const row of paged.items) next.add(row.id);
      }
      return next;
    });
  };

  const toggleRow = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const clearSelection = () => {
    setSelected(new Set());
    setConfirm(null);
  };

  const runDelete = async (ids: string[]) => {
    if (deleting || ids.length === 0) return;
    setDeleting(true);
    const deleted = new Set<string>();
    let blocked = false;
    try {
      for (const id of ids) {
        try {
          await deleteProduct(Number(id));
          deleted.add(id);
        } catch {
          blocked = true;
          showToast(
            deleted.size > 0 ? copy.toasts.partialDelete : copy.toasts.deleteFailed,
            "error",
          );
          break;
        }
      }
      if (deleted.size > 0) {
        markQueryCacheStale(QUERY_KEYS.products);
        markQueryCacheStale(QUERY_KEYS.categories);
        setSelected((prev) => {
          const next = new Set(prev);
          for (const id of deleted) next.delete(id);
          return next;
        });
        if (!blocked) {
          setConfirm(null);
          setMenuOpenId(null);
          showToast(copy.toasts.deleted, "success");
        } else {
          setConfirm(null);
        }
      }
      await reload();
    } finally {
      setDeleting(false);
    }
  };

  const onConfirmDelete = () => {
    if (!confirm) return;
    if (confirm.kind === "one") {
      void runDelete([confirm.id]);
      return;
    }
    void runDelete([...selected]);
  };

  const exportColumns = useMemo<ExportColumn[]>(
    () => [
      { key: "name", label: copy.columns.product },
      { key: "sku", label: copy.columns.sku },
      { key: "category", label: copy.columns.category },
      { key: "price", label: copy.columns.price },
      { key: "stock", label: copy.columns.stock },
      { key: "status", label: copy.columns.status },
    ],
    [copy.columns],
  );

  const exportRows = useMemo<ExportRow[]>(
    () =>
      filtered.map((row) => ({
        name: row.name,
        sku: row.sku,
        category: row.category,
        price: row.price,
        stock: formatProductStock(row.stock, copy.stockUnlimited),
        status: copy.statuses[row.status],
      })),
    [copy.statuses, filtered],
  );

  if (loading && !data) {
    return <TableRowsSkeleton columns={6} label="Loading products" />;
  }
  if (error && !data) {
    return <QueryError error={error} onRetry={() => void reload()} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <DashboardFilterTabs aria-label={copy.columns.status}>
        {TAB_ORDER.map((key) => {
          const item = copy.tabs[key];
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(key)}
              className={cn(
                "inline-flex shrink-0 min-h-10 items-center gap-2 rounded-full px-3.5 text-sm font-medium transition-colors duration-200",
                active
                  ? "bg-accent text-on-accent"
                  : "bg-surface text-muted hover:text-ink",
              )}
            >
              {item.label}
              <span
                className={cn(
                  "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold tabular-nums",
                  active ? "bg-on-accent/20 text-on-accent" : "bg-inset text-muted",
                )}
              >
                {tabCounts[key]}
              </span>
            </button>
          );
        })}
      </DashboardFilterTabs>

      <DashboardToolbar
        search={
          <DashboardToolbarSearch
            value={query}
            onChange={setQuery}
            placeholder={copy.searchPlaceholder}
          />
        }
        filters={
          <>
            {isPlatformAdmin ? (
              <StoreScopeFilter
                locale={locale}
                open={openMenu === "store"}
                onOpenChange={(next) => setOpenMenu(next ? "store" : null)}
              />
            ) : null}
            {showCategoryFilter ? (
              <FilterMenu
                label={category === "all" ? filters.categoryAll : category}
                sheetTitle={filters.sheetCategory}
                value={category}
                options={categoryOptions}
                open={openMenu === "category"}
                onOpenChange={(next) => setOpenMenu(next ? "category" : null)}
                onChange={setCategory}
              />
            ) : null}
            <FilterMenu
              label={`${filters.sortLabel}: ${filters.productSort[sort]}`}
              sheetTitle={filters.sheetSort}
              value={sort}
              options={sortOptions}
              open={openMenu === "sort"}
              onOpenChange={(next) => setOpenMenu(next ? "sort" : null)}
              onChange={(value) => setSort(value as ProductSortKey)}
            />
            <button
              type="button"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-surface px-3.5 text-sm font-medium text-muted transition-colors hover:text-ink"
              onClick={() => {
                if (exportRows.length === 0) {
                  showToast(exportCopy.empty, "info");
                  return;
                }
                setExportOpen(true);
              }}
            >
              <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden />
              {copy.export}
            </button>
          </>
        }
        primaryAction={
          isPlatformAdmin ? undefined : (
            <Button
              href="/dashboard/products/new"
              variant="accent"
              className="h-10 shrink-0 rounded-full px-3.5 text-sm"
            >
              <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden />
              {copy.addProduct}
            </Button>
          )
        }
      />

      {paged.total === 0 ? (
        <TableEmptyState
          icon={DASHBOARD_NAV_ICONS.products}
          title={copy.empty.title}
          description={copy.empty.description}
        />
      ) : (
        <>
          <MobileTableCardList>
            {paged.items.map((row) => {
              const Icon = StatusIcon[row.status];
              return (
                <MobileTableCard
                  key={row.id}
                  title={formatMobileCardTitle(copy.cardTitle, row.id)}
                  onMouseEnter={() =>
                    warmDashboardRoute(`/dashboard/products/${row.id}`)
                  }
                  onFocus={() =>
                    warmDashboardRoute(`/dashboard/products/${row.id}`)
                  }
                  onClick={() => router.push(`/dashboard/products/${row.id}`)}
                >
                  <MobileTableDetailRow
                    label={copy.columns.sku}
                    value={formatEmptyCell(row.sku)}
                  />
                  <MobileTableDetailRow
                    label={copy.columns.product}
                    value={
                      <span className="flex items-center gap-2">
                        <ProductCoverThumb
                          name={row.name}
                          coverUrl={row.coverUrl}
                          tone={row.tone}
                        />
                        <span className="min-w-0 truncate">{row.name}</span>
                      </span>
                    }
                  />
                  <MobileTableDetailRow
                    label={copy.columns.category}
                    value={formatEmptyCell(row.category)}
                  />
                  <MobileTableDetailRow
                    label={copy.columns.price}
                    value={
                      <span className="font-semibold tabular-nums">
                        {formatUzs(row.price)}
                        {copy.currencySuffix}
                      </span>
                    }
                  />
                  <MobileTableDetailRow
                    label={copy.columns.stock}
                    value={
                      <ProductStockDisplay
                        stock={row.stock}
                        unlimitedLabel={copy.stockUnlimited}
                      />
                    }
                  />
                  <MobileTableDetailRow
                    label={copy.columns.status}
                    value={
                      <span
                        className={cn(
                          "inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold",
                          statusTone[row.status],
                        )}
                      >
                        <Icon
                          className="h-3.5 w-3.5"
                          strokeWidth={2.25}
                          aria-hidden
                        />
                        {copy.statuses[row.status]}
                      </span>
                    }
                  />
                </MobileTableCard>
              );
            })}
          </MobileTableCardList>
          <section className="hidden overflow-hidden rounded-2xl bg-surface lg:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs font-medium text-muted">
                    <th className="h-14 w-12 px-4 align-middle">
                      <div className="flex items-center">
                        <Checkbox
                          checked={allVisibleSelected}
                          onChange={toggleAll}
                          aria-label={copy.selectAll}
                        />
                      </div>
                    </th>
                    <th className="h-14 pr-3 align-middle font-medium">
                      {copy.columns.sku}
                    </th>
                    <th className="h-14 pr-3 align-middle font-medium">{copy.columns.product}</th>
                    <th className="h-14 pr-3 align-middle font-medium">{copy.columns.category}</th>
                    <th className="h-14 pr-3 align-middle font-medium">{copy.columns.price}</th>
                    <th className="h-14 pr-3 align-middle font-medium">{copy.columns.stock}</th>
                    <th className="h-14 pr-3 align-middle font-medium">{copy.columns.status}</th>
                    <th className="h-14 w-12 pr-4 align-middle">
                      <span className="sr-only">{copy.rowActions}</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paged.items.map((row) => {
                    const Icon = StatusIcon[row.status];
                    return (
                      <tr
                        key={row.id}
                        className="cursor-pointer align-middle transition-colors hover:bg-inset/40"
                        onMouseEnter={() =>
                          warmDashboardRoute(`/dashboard/products/${row.id}`)
                        }
                        onClick={() =>
                          router.push(`/dashboard/products/${row.id}`)
                        }
                      >
                        <td
                          className="px-4 py-5 align-middle"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="flex items-center">
                            <Checkbox
                              checked={selected.has(row.id)}
                              onChange={() => toggleRow(row.id)}
                              aria-label={`${copy.selectRow} ${row.name}`}
                            />
                          </div>
                        </td>
                        <td className="py-5 pr-3 align-middle text-sm tabular-nums text-ink">
                          {formatEmptyCell(row.sku)}
                        </td>
                        <td className="py-5 pr-3 align-middle">
                          <div className="flex items-center gap-3">
                            <ProductCoverThumb
                              name={row.name}
                              coverUrl={row.coverUrl}
                              tone={row.tone}
                            />
                            <p className="min-w-0 truncate text-sm font-medium text-ink">
                              {row.name}
                            </p>
                          </div>
                        </td>
                        <td className="py-5 pr-3 align-middle text-sm text-ink">
                          {formatEmptyCell(row.category)}
                        </td>
                        <td className="py-5 pr-3 align-middle text-sm font-semibold tabular-nums text-ink">
                          {formatUzs(row.price)}
                          {copy.currencySuffix}
                        </td>
                        <td className="py-5 pr-3 align-middle text-sm text-ink">
                          <ProductStockDisplay
                            stock={row.stock}
                            unlimitedLabel={copy.stockUnlimited}
                          />
                        </td>
                        <td className="py-5 pr-3 align-middle">
                          <span
                            className={cn(
                              "inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold",
                              statusTone[row.status],
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden />
                            {copy.statuses[row.status]}
                          </span>
                        </td>
                        <td
                          className="py-5 pr-4 align-middle"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <RowActionsMenu
                            open={menuOpenId === row.id}
                            onOpenChange={(open) =>
                              setMenuOpenId(open ? row.id : null)
                            }
                            label={copy.rowActions}
                            sheetTitle={filters.sheetAction}
                          >
                            <RowActionsItem
                              danger
                              onClick={() => {
                                setMenuOpenId(null);
                                setConfirm({ kind: "one", id: row.id });
                              }}
                            >
                              {copy.actions.delete}
                            </RowActionsItem>
                          </RowActionsMenu>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <TablePagination
        page={paged.page}
        pageCount={paged.pageCount}
        total={paged.total}
        showing={formatShowingLabel(copy.showing, copy.showingTotal, paged)}
        onPageChange={setPage}
      />

      {showSelectionBar ? (
        <FloatingPageActions className="flex-col-reverse sm:flex-row sm:justify-end">
          {() => (
            <>
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-full px-4 text-sm"
                disabled={deleting}
                onClick={clearSelection}
              >
                {copy.actions.cancel}
              </Button>
              <Button
                type="button"
                variant="danger"
                className="h-10 rounded-full px-4 text-sm"
                disabled={deleting}
                onClick={() => setConfirm({ kind: "selected" })}
              >
                {copy.actions.delete}
              </Button>
            </>
          )}
        </FloatingPageActions>
      ) : null}

      <ConfirmModal
        open={confirm !== null}
        title={
          confirm?.kind === "one"
            ? copy.confirm.deleteOne.title
            : copy.confirm.deleteSelected.title
        }
        description={
          confirm?.kind === "one"
            ? copy.confirm.deleteOne.description
            : copy.confirm.deleteSelected.description
        }
        confirmLabel={copy.actions.confirm}
        cancelLabel={copy.actions.cancel}
        loading={deleting}
        onConfirm={onConfirmDelete}
        onClose={() => {
          if (!deleting) setConfirm(null);
        }}
      />

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        locale={locale}
        filename="storebox-products"
        columns={exportColumns}
        rows={exportRows}
      />
    </div>
  );
}

