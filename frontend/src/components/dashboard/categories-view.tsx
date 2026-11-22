"use client";

import { Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ConfirmModal } from "@/components/dashboard/confirm-modal";
import { DASHBOARD_NAV_ICONS } from "@/components/dashboard/dashboard-nav";
import {
  DashboardToolbar,
  DashboardToolbarSearch,
} from "@/components/dashboard/dashboard-toolbar";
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
import { getFilterCopy } from "@/content/dashboard/filters";
import type {
  CategoriesPageCopy,
  CategoryStatusKey,
} from "@/content/dashboard/categories";
import { ApiError } from "@/lib/api-client";
import { apiErrorMessage } from "@/lib/api-error-message";
import {
  deleteCategory,
  fetchCategoriesList,
  fetchPlatformCategoriesList,
} from "@/lib/api-queries";
import { StoreScopeFilter } from "@/components/dashboard/store-scope-filter";
import { useIsPlatformAdmin } from "@/lib/dashboard-identity";
import { usePlatformStoreScope } from "@/lib/use-platform-store-scope";
import { cn } from "@/lib/cn";
import { mapCategoryRow, type CategoryRow } from "@/lib/dashboard-mappers";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { formatShowingLabel, paginateItems } from "@/lib/pagination";
import { markQueryCacheStale, QUERY_KEYS } from "@/lib/query-cache";
import {
  CATEGORY_SORT_ORDER,
  type CategorySortKey,
} from "@/lib/table-filters";
import type { Locale } from "@/types/landing";

type CategoriesViewProps = {
  copy: CategoriesPageCopy;
  locale: Locale;
};

const statusTone: Record<CategoryStatusKey, string> = {
  active: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  inactive: "bg-inset text-muted",
};

type ConfirmState =
  | { kind: "one"; id: string }
  | { kind: "selected" }
  | null;

export function CategoriesView({ copy, locale }: CategoriesViewProps) {
  const router = useLocalizedRouter();
  const isPlatformAdmin = useIsPlatformAdmin();
  const { storeId: platformStoreId } = usePlatformStoreScope();
  const [storeMenuOpen, setStoreMenuOpen] = useState(false);
  const categoriesKey = isPlatformAdmin
    ? `platform:categories:${platformStoreId ?? "all"}`
    : QUERY_KEYS.categories;
  const { data, loading, error, reload } = useCachedQuery(
    categoriesKey,
    () =>
      isPlatformAdmin
        ? fetchPlatformCategoriesList({
            store_id: platformStoreId ?? undefined,
            page: 1,
            page_size: 100,
          })
        : fetchCategoriesList(),
    { staleMs: 45_000, platformScope: isPlatformAdmin },
  );
  const filters = useMemo(() => getFilterCopy(locale), [locale]);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<CategorySortKey>("newest");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [sortOpen, setSortOpen] = useState(false);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [deleting, setDeleting] = useState(false);

  const rows = useMemo<CategoryRow[]>(
    () => (data?.items ?? []).map(mapCategoryRow),
    [data?.items],
  );

  const sortOptions = useMemo(
    () => CATEGORY_SORT_ORDER.map((value) => ({ value, label: filters.categorySort[value] })),
    [filters.categorySort],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = q
      ? rows.filter((row) => row.name.toLowerCase().includes(q))
      : [...rows];
    const indexed = base.map((row, index) => ({ row, index }));
    indexed.sort((a, b) => {
      switch (sort) {
        case "nameAsc":
          return a.row.name.localeCompare(b.row.name);
        case "nameDesc":
          return b.row.name.localeCompare(a.row.name);
        case "productsDesc":
          return b.row.productsCount - a.row.productsCount;
        case "newest":
        default:
          return Number(b.row.id) - Number(a.row.id);
      }
    });
    return indexed.map((item) => item.row);
  }, [rows, query, sort]);

  useEffect(() => {
    setPage(1);
  }, [query, sort]);

  const paged = useMemo(() => paginateItems(filtered, page, 6), [filtered, page]);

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
          await deleteCategory(Number(id));
          deleted.add(id);
        } catch (error: unknown) {
          blocked = true;
          if (error instanceof ApiError && error.code === "CATEGORY_NOT_EMPTY") {
            showToast(
              deleted.size > 0 ? copy.toasts.partialDelete : copy.toasts.notEmpty,
              "error",
            );
          } else {
            showToast(copy.toasts.deleteFailed, "error");
          }
          break;
        }
      }
      if (deleted.size > 0) {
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

  if (loading && !data) {
    return <TableRowsSkeleton columns={5} label="Loading categories" />;
  }
  if (error && !data) {
    return <QueryError error={error} onRetry={() => void reload()} />;
  }

  return (
    <div className="flex flex-col gap-4">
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
                open={storeMenuOpen}
                onOpenChange={setStoreMenuOpen}
              />
            ) : null}
          <FilterMenu
            label={`${filters.sortLabel}: ${filters.categorySort[sort]}`}
            sheetTitle={filters.sheetSort}
            value={sort}
            options={sortOptions}
            open={sortOpen}
            onOpenChange={setSortOpen}
            onChange={(value) => setSort(value as CategorySortKey)}
          />
          </>
        }
        primaryAction={
          isPlatformAdmin ? undefined : (
            <Button
              href="/dashboard/categories/new"
              variant="accent"
              className="h-10 shrink-0 rounded-full px-3.5 text-sm"
            >
              <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden />
              {copy.addCategory}
            </Button>
          )
        }
      />

      {paged.total === 0 ? (
        <TableEmptyState
          icon={DASHBOARD_NAV_ICONS.categories}
          title={copy.empty.title}
          description={copy.empty.description}
        />
      ) : (
        <>
          <MobileTableCardList>
            {paged.items.map((row) => (
              <MobileTableCard
                key={row.id}
                title={formatMobileCardTitle(copy.cardTitle, row.id)}
                onClick={() => router.push(`/dashboard/categories/${row.id}`)}
              >
                <MobileTableDetailRow
                  label={copy.columns.category}
                  value={row.name}
                />
                <MobileTableDetailRow
                  label={copy.columns.products}
                  value={row.productsLabel}
                />
                <MobileTableDetailRow
                  label={copy.columns.status}
                  value={
                    <span
                      className={cn(
                        "inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-semibold",
                        statusTone[row.status],
                      )}
                    >
                      {copy.statuses[row.status]}
                    </span>
                  }
                />
              </MobileTableCard>
            ))}
          </MobileTableCardList>
          <section className="hidden overflow-hidden rounded-2xl bg-surface lg:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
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
                      {copy.columns.category}
                    </th>
                    <th className="h-14 pr-3 align-middle font-medium">
                      {copy.columns.products}
                    </th>
                    <th className="h-14 pr-3 align-middle font-medium">
                      {copy.columns.status}
                    </th>
                    <th className="h-14 w-12 pr-4 align-middle">
                      <span className="sr-only">{copy.rowActions}</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paged.items.map((row) => (
                    <tr
                      key={row.id}
                      className="cursor-pointer align-middle transition-colors hover:bg-inset/40"
                      onClick={() =>
                        router.push(`/dashboard/categories/${row.id}`)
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
                      <td className="py-5 pr-3 align-middle text-sm font-medium text-ink">
                        {row.name}
                      </td>
                      <td className="py-5 pr-3 align-middle text-sm text-muted">
                        {row.productsLabel}
                      </td>
                      <td className="py-5 pr-3 align-middle">
                        <span
                          className={cn(
                            "inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-semibold",
                            statusTone[row.status],
                          )}
                        >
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
                  ))}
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
    </div>
  );
}

