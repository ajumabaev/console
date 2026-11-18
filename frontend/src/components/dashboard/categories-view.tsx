"use client";

import { MoreHorizontal, Plus, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { DASHBOARD_NAV_ICONS } from "@/components/dashboard/dashboard-nav";
import { FilterMenu } from "@/components/dashboard/filter-menu";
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
import { deleteCategory, fetchCategoriesList } from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import { mapCategoryRow, type CategoryRow } from "@/lib/dashboard-mappers";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { useCloseOverlayOnPageScroll } from "@/lib/overlay-scroll";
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

const floatingActionsClass =
  "pointer-events-none fixed inset-x-0 bottom-0 z-20 px-4 pb-4 sm:px-5 lg:left-[var(--sidebar-offset,0px)]";

const floatingActionsInnerClass =
  "pointer-events-auto mx-auto flex w-full max-w-[1152px] flex-col-reverse gap-2 rounded-2xl bg-surface px-4 py-3 shadow-[0_8px_28px_rgb(0_0_0/0.10)] dark:shadow-[0_8px_28px_rgb(0_0_0/0.35)] sm:flex-row sm:items-center sm:justify-between";

type ConfirmState =
  | { kind: "one"; id: string }
  | { kind: "selected" }
  | null;

function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.detail) return error.detail;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function CategoriesView({ copy, locale }: CategoriesViewProps) {
  const router = useLocalizedRouter();
  const { data, loading, error, reload } = useCachedQuery(
    QUERY_KEYS.categories,
    () => fetchCategoriesList(),
    { staleMs: 45_000 },
  );
  const filters = useMemo(() => getFilterCopy(locale), [locale]);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<CategorySortKey>("manual");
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
        case "manual":
        default:
          return a.row.sortOrder - b.row.sortOrder || a.index - b.index;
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
          await deleteCategory(Number(id));
        } catch (error: unknown) {
          if (error instanceof ApiError && error.code === "CATEGORY_NOT_EMPTY") {
            showToast(copy.toasts.notEmpty, "error");
          } else {
            showToast(apiErrorMessage(error, copy.toasts.deleteFailed), "error");
          }
          return;
        }
      }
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

  if (loading && !data) {
    return <TableRowsSkeleton columns={5} label="Loading categories" />;
  }
  if (error && !data) {
    return <QueryError error={error} onRetry={() => void reload()} />;
  }

  return (
    <div className={cn("flex flex-col gap-4", (showSelectionBar || confirm) && "pb-28")}>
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
            className="h-10 w-full rounded-full bg-surface py-2 pl-10 pr-4 text-sm text-ink outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent/40"
          />
        </label>
        <FilterMenu
          label={`${filters.sortLabel}: ${filters.categorySort[sort]}`}
          value={sort}
          options={sortOptions}
          open={sortOpen}
          onOpenChange={setSortOpen}
          onChange={(value) => setSort(value as CategorySortKey)}
        />
        <Button
          href="/dashboard/categories/new"
          variant="accent"
          className="h-10 shrink-0 rounded-full px-3.5 text-sm"
        >
          <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden />
          {copy.addCategory}
        </Button>
      </div>

      {paged.total === 0 ? (
        <TableEmptyState
          icon={DASHBOARD_NAV_ICONS.categories}
          title={copy.empty.title}
          description={copy.empty.description}
        />
      ) : (
        <section className="overflow-hidden rounded-2xl bg-surface">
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
                        deleteLabel={copy.actions.delete}
                        onDelete={() => {
                          setMenuOpenId(null);
                          setConfirm({ kind: "one", id: row.id });
                        }}
                      />
                    </td>
                  </tr>
                ))}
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
