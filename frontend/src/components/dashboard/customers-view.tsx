"use client";

import { Calendar, Download, MoreHorizontal, Search } from "lucide-react";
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
import type {
  CustomerStatusKey,
  CustomersPageCopy,
} from "@/content/dashboard/customers";
import { getExportModalCopy } from "@/content/dashboard/export";
import { getFilterCopy } from "@/content/dashboard/filters";
import { fetchCustomersList } from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import {
  daysAgoFromIso,
  mapCustomerRow,
  type CustomerRow,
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

type CustomersViewProps = {
  copy: CustomersPageCopy;
  locale: Locale;
};

type StatusFilter = "all" | CustomerStatusKey;
type MenuKey = "period" | "status" | null;

const statusTone: Record<CustomerStatusKey, string> = {
  regular: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  active: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  inactive: "bg-inset text-muted",
};

export function CustomersView({ copy, locale }: CustomersViewProps) {
  const { data, loading, error, reload } = useCachedQuery(
    QUERY_KEYS.customers,
    () => fetchCustomersList(),
    { staleMs: 45_000 },
  );
  const filters = useMemo(() => getFilterCopy(locale), [locale]);
  const exportCopy = useMemo(() => getExportModalCopy(locale), [locale]);
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const rows = useMemo<CustomerRow[]>(
    () => (data?.items ?? []).map(mapCustomerRow),
    [data?.items],
  );

  const periodOptions = useMemo(
    () => PERIOD_ORDER.map((value) => ({ value, label: filters.periods[value] })),
    [filters.periods],
  );

  const statusOptions = useMemo(
    () => [
      { value: "all", label: filters.customersAll },
      ...(["regular", "active", "inactive"] as CustomerStatusKey[]).map((value) => ({
        value,
        label: copy.statuses[value],
      })),
    ],
    [copy.statuses, filters.customersAll],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (!withinPeriod(daysAgoFromIso(row.lastOrderAt), period)) return false;
      if (status !== "all" && row.status !== status) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) || row.username.toLowerCase().includes(q)
      );
    });
  }, [rows, period, query, status]);

  useEffect(() => {
    setPage(1);
  }, [query, period, status]);

  const paged = useMemo(() => paginateItems(filtered, page, 6), [filtered, page]);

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

  const statusLabel =
    status === "all" ? filters.customersAll : copy.statuses[status];

  const exportColumns = useMemo<ExportColumn[]>(
    () => [
      { key: "name", label: copy.columns.customer },
      { key: "username", label: copy.columns.username },
      { key: "orders", label: copy.columns.orders },
      { key: "spent", label: copy.columns.spent },
      { key: "lastOrder", label: copy.columns.lastOrder },
      { key: "status", label: copy.columns.status },
    ],
    [copy.columns],
  );

  const exportRows = useMemo<ExportRow[]>(
    () =>
      filtered.map((row) => ({
        name: row.name,
        username: row.username,
        orders: row.orders,
        spent: row.spent,
        lastOrder: row.lastOrder,
        status: copy.statuses[row.status],
      })),
    [copy.statuses, filtered],
  );

  if (loading && !data) {
    return <TableRowsSkeleton columns={6} label="Loading customers" />;
  }
  if (error && !data) {
    return <QueryError error={error} onRetry={() => void reload()} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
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
          label={filters.periods[period]}
          value={period}
          options={periodOptions}
          open={openMenu === "period"}
          onOpenChange={(next) => setOpenMenu(next ? "period" : null)}
          onChange={(value) => setPeriod(value as PeriodKey)}
          icon={<Calendar className="h-4 w-4" strokeWidth={1.75} aria-hidden />}
        />
        <FilterMenu
          label={statusLabel}
          value={status}
          options={statusOptions}
          open={openMenu === "status"}
          onOpenChange={(next) => setOpenMenu(next ? "status" : null)}
          onChange={(value) => setStatus(value as StatusFilter)}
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
          icon={DASHBOARD_NAV_ICONS.customers}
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
                  <th className="h-14 pr-3 align-middle font-medium">{copy.columns.customer}</th>
                  <th className="h-14 pr-3 align-middle font-medium">{copy.columns.username}</th>
                  <th className="h-14 pr-3 align-middle font-medium">{copy.columns.orders}</th>
                  <th className="h-14 pr-3 align-middle font-medium">{copy.columns.spent}</th>
                  <th className="h-14 pr-3 align-middle font-medium">{copy.columns.lastOrder}</th>
                  <th className="h-14 pr-3 align-middle font-medium">{copy.columns.status}</th>
                  <th className="h-14 w-12 pr-4 align-middle">
                    <span className="sr-only">{copy.rowActions}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paged.items.map((row) => (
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
                    <td className="py-5 pr-3 align-middle text-sm font-medium text-ink">
                      {row.name}
                    </td>
                    <td className="py-5 pr-3 align-middle text-sm text-muted">
                      {row.username}
                    </td>
                    <td className="py-5 pr-3 align-middle text-sm tabular-nums text-ink">
                      {row.orders}
                    </td>
                    <td className="py-5 pr-3 align-middle text-sm font-semibold tabular-nums text-ink">
                      {formatUzs(row.spent)}
                      {copy.currencySuffix}
                    </td>
                    <td className="py-5 pr-3 align-middle text-sm text-muted">{row.lastOrder}</td>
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
                    <td className="py-5 pr-4 align-middle">
                      <button
                        type="button"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink"
                        aria-label={copy.rowActions}
                      >
                        <MoreHorizontal className="h-4 w-4" strokeWidth={1.75} />
                      </button>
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

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        locale={locale}
        filename="storebox-customers"
        columns={exportColumns}
        rows={exportRows}
      />
    </div>
  );
}
