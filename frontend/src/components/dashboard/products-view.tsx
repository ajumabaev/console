"use client";

import { Check, Download, MoreHorizontal, Plus, Search, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { DASHBOARD_NAV_ICONS } from "@/components/dashboard/dashboard-nav";
import { ExportModal } from "@/components/dashboard/export-modal";
import { FilterMenu } from "@/components/dashboard/filter-menu";
import { QueryError } from "@/components/dashboard/query-error";
import { TableEmptyState } from "@/components/dashboard/table-empty-state";
import { TablePagination } from "@/components/dashboard/table-pagination";
import { showToast } from "@/components/toast/toast-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { TableRowsSkeleton } from "@/components/ui/skeleton";
import { getExportModalCopy } from "@/content/dashboard/export";
import { getFilterCopy } from "@/content/dashboard/filters";
import type {
  ProductStatusKey,
  ProductTabKey,
  ProductsPageCopy,
} from "@/content/dashboard/products";
import { ApiError } from "@/lib/api-client";
import { deleteProduct, fetchProductsList } from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import { mapProductRow, type ProductRow } from "@/lib/dashboard-mappers";
import type { ExportColumn, ExportRow } from "@/lib/export-download";
import { formatUzs } from "@/lib/format";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { useCloseOverlayOnPageScroll } from "@/lib/overlay-scroll";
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

type MenuKey = "category" | "sort" | null;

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

const floatingActionsClass =
  "pointer-events-none fixed inset-x-0 bottom-0 z-20 px-4 pb-4 sm:px-5 lg:left-[var(--sidebar-offset,0px)]";

const floatingActionsInnerClass =
  "pointer-events-auto mx-auto flex w-full max-w-[1152px] flex-col-reverse gap-2 rounded-2xl bg-surface px-4 py-3 shadow-[0_8px_28px_rgb(0_0_0/0.10)] dark:shadow-[0_8px_28px_rgb(0_0_0/0.35)] sm:flex-row sm:items-center sm:justify-between";

function matchesTab(status: ProductStatusKey, stock: number, tab: ProductTabKey): boolean {
  if (tab === "all") return status !== "archived";
  if (tab === "inStock") return status === "active" && stock > 0;
  if (tab === "outOfStock") return status === "outOfStock" || stock === 0;
  return status === "archived";
}

function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.detail) return error.detail;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function ProductsView({ copy, locale, initialTab }: ProductsViewProps) {
  const { data, loading, error, reload } = useCachedQuery(
    QUERY_KEYS.products,
    () => fetchProductsList(),
    { staleMs: 45_000 },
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
  const showSelectionBar = selectedCount > 0 && confirm === null;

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
    try {
      for (const id of ids) {
        try {
          await deleteProduct(Number(id));
        } catch (error: unknown) {
          showToast(apiErrorMessage(error, copy.toasts.deleteFailed), "error");
          return;
        }
      }
      markQueryCacheStale(QUERY_KEYS.products);
      markQueryCacheStale(QUERY_KEYS.categories);
      setSelected((prev) => {
        const next = new Set(prev);
        for (const id of ids) next.delete(id);
        return next;
      });
      setConfirm(null);
      setMenuOpenId(null);
      showToast(copy.toasts.deleted, "success");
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
      { key: "sku", label: "SKU" },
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
        stock: row.stock,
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
    <div className={cn("flex flex-col gap-4", (showSelectionBar || confirm) && "pb-28")}>
      <div className="flex flex-wrap items-center gap-2">
        {TAB_ORDER.map((key) => {
          const item = copy.tabs[key];
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                "inline-flex min-h-10 items-center gap-2 rounded-full px-3.5 text-sm font-medium transition-colors duration-200",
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
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            strokeWidth={1.75}
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={copy.searchPlaceholder}
            className="h-10 w-full rounded-full bg-surface py-2 pl-10 pr-4 text-sm text-ink outline-none ring-0 placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent/40"
          />
        </label>
        {showCategoryFilter ? (
          <FilterMenu
            label={category === "all" ? filters.categoryAll : category}
            value={category}
            options={categoryOptions}
            open={openMenu === "category"}
            onOpenChange={(next) => setOpenMenu(next ? "category" : null)}
            onChange={setCategory}
          />
        ) : null}
        <FilterMenu
          label={`${filters.sortLabel}: ${filters.productSort[sort]}`}
          value={sort}
          options={sortOptions}
          open={openMenu === "sort"}
          onOpenChange={(next) => setOpenMenu(next ? "sort" : null)}
          onChange={(value) => setSort(value as ProductSortKey)}
        />
        <button
          type="button"
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-surface px-3.5 text-sm font-medium text-muted transition-colors hover:text-ink"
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
        <Button
          href="/dashboard/products/new"
          variant="accent"
          className="h-10 shrink-0 rounded-full px-3.5 text-sm"
        >
          <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden />
          {copy.addProduct}
        </Button>
      </div>

      {paged.total === 0 ? (
        <TableEmptyState
          icon={DASHBOARD_NAV_ICONS.products}
          title={copy.empty.title}
          description={copy.empty.description}
        />
      ) : (
        <section className="overflow-hidden rounded-2xl bg-surface">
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
                    <tr key={row.id} className="align-middle">
                      <td className="px-4 py-5 align-middle">
                        <div className="flex items-center">
                          <Checkbox
                            checked={selected.has(row.id)}
                            onChange={() => toggleRow(row.id)}
                            aria-label={`${copy.selectRow} ${row.name}`}
                          />
                        </div>
                      </td>
                      <td className="py-5 pr-3 align-middle">
                        <div className="flex items-center gap-3">
                          <span
                            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                            style={{ backgroundColor: row.tone }}
                            aria-hidden
                          >
                            {row.name.slice(0, 1)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-ink">{row.name}</p>
                            <p className="truncate text-xs text-muted">
                              {copy.skuPrefix}
                              {row.sku}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-5 pr-3 align-middle text-sm text-ink">{row.category}</td>
                      <td className="py-5 pr-3 align-middle text-sm font-semibold tabular-nums text-ink">
                        {formatUzs(row.price)}
                        {copy.currencySuffix}
                      </td>
                      <td className="py-5 pr-3 align-middle text-sm tabular-nums text-ink">
                        {row.stock}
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
                      <td className="py-5 pr-4 align-middle">
                        <RowActionsMenu
                          open={menuOpenId === row.id}
                          onOpenChange={(open) =>
                            setMenuOpenId(open ? row.id : null)
                          }
                          label={copy.rowActions}
                          deleteLabel={copy.actions.delete}
                          onDelete={() => {
                            setMenuOpenId(null);
                            setConfirm({ kind: "one", id: row.id });
                          }}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <TablePagination
        page={paged.page}
        pageCount={paged.pageCount}
        total={paged.total}
        showing={formatShowingLabel(copy.showing, copy.showingTotal, paged)}
        onPageChange={setPage}
      />

      {showSelectionBar ? (
        <div className={floatingActionsClass}>
          <div className={cn(floatingActionsInnerClass, "sm:justify-end")}>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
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
            </div>
          </div>
        </div>
      ) : null}

      {confirm ? (
        <div className={floatingActionsClass}>
          <div className={floatingActionsInnerClass}>
            <p className="px-1 text-sm text-ink sm:max-w-[36rem] sm:px-0">
              {confirm.kind === "one"
                ? copy.confirm.deleteOne
                : copy.confirm.deleteSelected}
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-full px-4 text-sm"
                disabled={deleting}
                onClick={() => setConfirm(null)}
              >
                {copy.actions.cancel}
              </Button>
              <Button
                type="button"
                variant="danger"
                className="h-10 rounded-full px-4 text-sm"
                disabled={deleting}
                loading={deleting}
                onClick={onConfirmDelete}
              >
                {copy.actions.confirm}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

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

function RowActionsMenu({
  open,
  onOpenChange,
  label,
  deleteLabel,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label: string;
  deleteLabel: string;
  onDelete: () => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const triggerId = useId();

  useCloseOverlayOnPageScroll(open, () => onOpenChange(false), rootRef);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      onOpenChange(false);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onOpenChange(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onOpenChange]);

  return (
    <div ref={rootRef} className="relative">
      <button
        id={triggerId}
        type="button"
        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onOpenChange(!open)}
      >
        <MoreHorizontal className="h-4 w-4" strokeWidth={1.75} />
      </button>
      {open ? (
        <div
          id={panelId}
          role="menu"
          aria-labelledby={triggerId}
          data-dashboard-overlay=""
          className="absolute right-0 top-[calc(100%+0.5rem)] z-40 min-w-[10rem] overflow-hidden rounded-2xl bg-surface py-1.5 shadow-[0_12px_40px_rgb(0_0_0/0.14)] dark:shadow-[0_12px_40px_rgb(0_0_0/0.45)]"
        >
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center px-3.5 py-2.5 text-left text-sm text-danger transition-colors hover:bg-inset"
            onClick={onDelete}
          >
            {deleteLabel}
          </button>
        </div>
      ) : null}
    </div>
  );
}
