"use client";

import {
  Check,
  Clock3,
  Download,
  MoreHorizontal,
  Search,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { DASHBOARD_NAV_ICONS } from "@/components/dashboard/dashboard-nav";
import { ExportModal } from "@/components/dashboard/export-modal";
import { FilterMenu } from "@/components/dashboard/filter-menu";
import { QueryError } from "@/components/dashboard/query-error";
import { TableEmptyState } from "@/components/dashboard/table-empty-state";
import { TablePagination } from "@/components/dashboard/table-pagination";
import { showToast } from "@/components/toast/toast-provider";
import { Checkbox } from "@/components/ui/checkbox";
import { TableRowsSkeleton } from "@/components/ui/skeleton";
import { getExportModalCopy } from "@/content/dashboard/export";
import { getFilterCopy } from "@/content/dashboard/filters";
import type { OrderStatusKey } from "@/content/dashboard/messages";
import type { OrdersPageCopy, OrdersStatusFilter } from "@/content/dashboard/orders";
import { fetchOrdersList } from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import {
  daysAgoFromIso,
  mapOrderRow,
  type OrderRow,
} from "@/lib/dashboard-mappers";
import type { ExportColumn, ExportRow } from "@/lib/export-download";
import { formatUzs } from "@/lib/format";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { formatShowingLabel, paginateItems } from "@/lib/pagination";
import { QUERY_KEYS } from "@/lib/query-cache";
import {
  PERIOD_ORDER,
  type PeriodKey,
  withinPeriod,
} from "@/lib/table-filters";
import type { Locale } from "@/types/landing";

type OrdersViewProps = {
  copy: OrdersPageCopy;
  locale: Locale;
};

type MenuKey = "period" | "status" | null;

const PAGE_SIZE = 6;

const statusTone: Record<OrderStatusKey, string> = {
  processing: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  completed: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  cancelled: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
};

const StatusIcon = {
  processing: Clock3,
  completed: Check,
  cancelled: X,
} as const;

export function OrdersView({ copy, locale }: OrdersViewProps) {
  const { data, loading, error, reload } = useCachedQuery(
    QUERY_KEYS.orders,
    () => fetchOrdersList(),
    { staleMs: 45_000 },
  );
  const filters = useMemo(() => getFilterCopy(locale), [locale]);
  const exportCopy = useMemo(() => getExportModalCopy(locale), [locale]);
  const [status, setStatus] = useState<OrdersStatusFilter>("all");
  const [period, setPeriod] = useState<PeriodKey>("7d");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const rows = useMemo<OrderRow[]>(
    () => (data?.items ?? []).map(mapOrderRow),
    [data?.items],
  );

  const periodOptions = useMemo(
    () => PERIOD_ORDER.map((value) => ({ value, label: filters.periods[value] })),
    [filters.periods],
  );

  const statusOptions = useMemo(
    () => [
      { value: "all", label: copy.statusAll },
      ...(["processing", "completed", "cancelled"] as OrderStatusKey[]).map((value) => ({
        value,
        label: copy.statuses[value],
      })),
    ],
    [copy.statusAll, copy.statuses],
  );

  const searched = useMemo(() => {
    const q = query.trim().toLowerCase();
    const byPeriod = rows.filter((row) => {
      const item = data?.items.find((o) => o.number === row.id);
      return withinPeriod(daysAgoFromIso(item?.created_at) ?? 0, period);
    });
    if (!q) return byPeriod;
    return byPeriod.filter(
      (row) =>
        row.id.toLowerCase().includes(q) ||
        row.customer.toLowerCase().includes(q) ||
        row.handle.toLowerCase().includes(q),
    );
  }, [data?.items, period, query, rows]);

  const filtered = useMemo(() => {
    if (status === "all") return searched;
    return searched.filter((row) => row.status === status);
  }, [searched, status]);

  useEffect(() => {
    setPage(1);
  }, [status, query, period]);

  const paged = useMemo(
    () => paginateItems(filtered, page, PAGE_SIZE),
    [filtered, page],
  );

  useEffect(() => {
    if (page !== paged.page) setPage(paged.page);
  }, [page, paged.page]);

  const allVisibleSelected =
    paged.items.length > 0 && paged.items.every((row) => selected.has(row.id));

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

  const statusButtonLabel =
    status === "all"
      ? `${filters.statusPrefix}${copy.statusAll}`
      : `${filters.statusPrefix}${copy.statuses[status]}`;

  const exportColumns = useMemo<ExportColumn[]>(
    () => [
      { key: "id", label: copy.columns.id },
      { key: "customer", label: copy.columns.customer },
      { key: "handle", label: "Telegram" },
      { key: "products", label: copy.columns.products },
      { key: "amount", label: copy.columns.amount },
      { key: "status", label: copy.columns.status },
      { key: "date", label: copy.columns.date },
    ],
    [copy.columns],
  );

  const exportRows = useMemo<ExportRow[]>(
    () =>
      filtered.map((row) => ({
        id: row.id,
        customer: row.customer,
        handle: row.handle,
        products: row.products.map((p) => `${p.name}×${p.qty}`).join("; "),
        amount: row.amount,
        status: copy.statuses[row.status],
        date: row.date,
      })),
    [copy.statuses, filtered],
  );

  if (loading && !data) {
    return <TableRowsSkeleton columns={6} label="Loading orders" />;
  }
  if (error && !data) {
    return <QueryError error={error} onRetry={() => void reload()} />;
  }

  return (
    <div className="flex flex-col gap-4">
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
        <FilterMenu
          label={filters.periods[period]}
          value={period}
          options={periodOptions}
          open={openMenu === "period"}
          onOpenChange={(next) => setOpenMenu(next ? "period" : null)}
          onChange={(value) => setPeriod(value as PeriodKey)}
        />
        <FilterMenu
          label={statusButtonLabel}
          value={status}
          options={statusOptions}
          open={openMenu === "status"}
          onOpenChange={(next) => setOpenMenu(next ? "status" : null)}
          onChange={(value) => setStatus(value as OrdersStatusFilter)}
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
      </div>

      {paged.total === 0 ? (
        <TableEmptyState
          icon={DASHBOARD_NAV_ICONS.orders}
          title={copy.empty.title}
          description={copy.empty.description}
        />
      ) : (
        <section className="overflow-hidden rounded-2xl bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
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
                  <th className="h-14 pr-3 align-middle font-medium">{copy.columns.id}</th>
                  <th className="h-14 pr-3 align-middle font-medium">{copy.columns.customer}</th>
                  <th className="h-14 pr-3 align-middle font-medium">{copy.columns.products}</th>
                  <th className="h-14 pr-3 align-middle font-medium">{copy.columns.amount}</th>
                  <th className="h-14 pr-3 align-middle font-medium">{copy.columns.status}</th>
                  <th className="h-14 pr-3 align-middle font-medium">{copy.columns.date}</th>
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
                            aria-label={`${copy.selectRow} ${row.id}`}
                          />
                        </div>
                      </td>
                      <td className="py-5 pr-3 text-xs font-semibold tabular-nums text-ink sm:text-sm">
                        {row.id}
                      </td>
                      <td className="py-5 pr-3 text-sm font-medium text-ink">
                        {row.customer}
                      </td>
                      <td className="py-5 pr-3">
                        <div className="flex items-center gap-2">
                          <div className="flex -space-x-2">
                            {row.products.map((product) => (
                              <span
                                key={`${row.id}-${product.name}`}
                                title={product.name}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold text-white ring-2 ring-surface"
                                style={{ backgroundColor: product.tone }}
                              >
                                {product.name.slice(0, 1)}
                              </span>
                            ))}
                          </div>
                          <span className="text-xs text-muted tabular-nums">
                            {row.products.map((p) => `×${p.qty}`).join(" · ")}
                          </span>
                        </div>
                      </td>
                      <td className="py-5 pr-3 text-xs font-semibold tabular-nums text-ink sm:text-sm">
                        {formatUzs(row.amount)}
                        {copy.currencySuffix}
                      </td>
                      <td className="py-5 pr-3">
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
                      <td className="py-5 pr-3 text-xs text-muted sm:text-sm">{row.date}</td>
                      <td className="py-5 pr-4">
                        <button
                          type="button"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink"
                          aria-label={copy.rowActions}
                        >
                          <MoreHorizontal className="h-4 w-4" strokeWidth={1.75} />
                        </button>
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

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        locale={locale}
        filename="storebox-orders"
        columns={exportColumns}
        rows={exportRows}
      />
    </div>
  );
}
