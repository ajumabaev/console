"use client";

import { Calendar, Download } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { DASHBOARD_NAV_ICONS } from "@/components/dashboard/dashboard-nav";
import {
  DashboardToolbar,
  DashboardToolbarSearch,
} from "@/components/dashboard/dashboard-toolbar";
import { ExportModal } from "@/components/dashboard/export-modal";
import { FilterMenu } from "@/components/dashboard/filter-menu";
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
import { useLocalizedRouter } from "@/components/ui/localized-link";
import { TableRowsSkeleton } from "@/components/ui/skeleton";
import type {
  CustomerStatusKey,
  CustomersPageCopy,
} from "@/content/dashboard/customers";
import { getExportModalCopy } from "@/content/dashboard/export";
import { getFilterCopy } from "@/content/dashboard/filters";
import {
  fetchCustomersList,
  fetchPlatformCustomersList,
} from "@/lib/api-queries";
import { StoreScopeFilter } from "@/components/dashboard/store-scope-filter";
import { useUserTimezone } from "@/components/dashboard/user-timezone-provider";
import { useIsPlatformAdmin } from "@/lib/dashboard-identity";
import { usePlatformStoreScope } from "@/lib/use-platform-store-scope";
import { cn } from "@/lib/cn";
import {
  mapCustomerRow,
  type CustomerRow,
} from "@/lib/dashboard-mappers";
import type { ExportColumn, ExportRow } from "@/lib/export-download";
import { formatEmptyCell, formatUzs } from "@/lib/format";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { formatShowingLabel, paginateItems } from "@/lib/pagination";
import { QUERY_KEYS } from "@/lib/query-cache";
import {
  PERIOD_ORDER,
  type PeriodKey,
  withinPeriodInTimezone,
} from "@/lib/table-filters";
import type { Locale } from "@/types/landing";

type CustomersViewProps = {
  copy: CustomersPageCopy;
  locale: Locale;
};

type StatusFilter = "all" | CustomerStatusKey;
type MenuKey = "period" | "status" | "store" | null;

const statusTone: Record<CustomerStatusKey, string> = {
  active: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  frozen: "bg-inset text-muted",
  blocked: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
};

export function CustomersView({ copy, locale }: CustomersViewProps) {
  const router = useLocalizedRouter();
  const reportingTz = useUserTimezone();
  const isPlatformAdmin = useIsPlatformAdmin();
  const { storeId: platformStoreId } = usePlatformStoreScope();
  const customersKey = isPlatformAdmin
    ? `platform:customers:${platformStoreId ?? "all"}`
    : QUERY_KEYS.customers;
  const { data, loading, error, reload } = useCachedQuery(
    customersKey,
    () =>
      isPlatformAdmin
        ? fetchPlatformCustomersList({
            store_id: platformStoreId ?? undefined,
            page: 1,
            page_size: 100,
          })
        : fetchCustomersList(),
    { staleMs: 45_000, platformScope: isPlatformAdmin },
  );
  const filters = useMemo(() => getFilterCopy(locale), [locale]);
  const exportCopy = useMemo(() => getExportModalCopy(locale), [locale]);
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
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
      ...(["active", "frozen", "blocked"] as CustomerStatusKey[]).map((value) => ({
        value,
        label: copy.statuses[value],
      })),
    ],
    [copy.statuses, filters.customersAll],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      const activityIso = row.lastOrderAt ?? row.createdAt;
      if (row.orders > 0 && activityIso) {
        if (!withinPeriodInTimezone(activityIso, period, reportingTz)) return false;
      }
      if (status !== "all" && row.status !== status) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) || row.username.toLowerCase().includes(q)
      );
    });
  }, [rows, period, query, reportingTz, status]);

  useEffect(() => {
    setPage(1);
  }, [query, period, status]);

  const paged = useMemo(() => paginateItems(filtered, page, 6), [filtered, page]);

  useEffect(() => {
    if (page !== paged.page) setPage(paged.page);
  }, [page, paged.page]);

  const statusLabel =
    status === "all" ? filters.customersAll : copy.statuses[status];

  const exportColumns = useMemo<ExportColumn[]>(
    () => [
      { key: "name", label: copy.columns.customer },
      { key: "username", label: copy.columns.username },
      { key: "orders", label: copy.columns.orders },
      { key: "spent", label: copy.columns.spent },
      { key: "lastOrder", label: copy.columns.lastOrder },
      { key: "activity", label: copy.columns.activity },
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
        activity: row.online ? copy.onlineBadge : copy.offlineBadge,
        status: copy.statuses[row.status],
      })),
    [copy.offlineBadge, copy.onlineBadge, copy.statuses, filtered],
  );

  if (loading && !data) {
    return <TableRowsSkeleton columns={7} label="Loading customers" />;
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
                open={openMenu === "store"}
                onOpenChange={(next) => setOpenMenu(next ? "store" : null)}
              />
            ) : null}
            <FilterMenu
              label={filters.periods[period]}
              sheetTitle={filters.sheetPeriod}
              value={period}
              options={periodOptions}
              open={openMenu === "period"}
              onOpenChange={(next) => setOpenMenu(next ? "period" : null)}
              onChange={(value) => setPeriod(value as PeriodKey)}
              icon={<Calendar className="h-4 w-4" strokeWidth={1.75} aria-hidden />}
            />
            <FilterMenu
              label={statusLabel}
              sheetTitle={filters.sheetStatus}
              value={status}
              options={statusOptions}
              open={openMenu === "status"}
              onOpenChange={(next) => setOpenMenu(next ? "status" : null)}
              onChange={(value) => setStatus(value as StatusFilter)}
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
      />

      {paged.total === 0 ? (
        <TableEmptyState
          icon={DASHBOARD_NAV_ICONS.customers}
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
                onClick={() => router.push(`/dashboard/customers/${row.id}`)}
              >
                <MobileTableDetailRow
                  label={copy.columns.customer}
                  value={row.name}
                />
                <MobileTableDetailRow
                  label={copy.columns.username}
                  value={row.username}
                />
                <MobileTableDetailRow
                  label={copy.columns.orders}
                  value={
                    <span className="tabular-nums">{row.orders}</span>
                  }
                />
                <MobileTableDetailRow
                  label={copy.columns.spent}
                  value={
                    <span className="font-semibold tabular-nums">
                      {formatUzs(row.spent)}
                      {copy.currencySuffix}
                    </span>
                  }
                />
                <MobileTableDetailRow
                  label={copy.columns.lastOrder}
                  value={row.lastOrder}
                />
                <MobileTableDetailRow
                  label={copy.columns.activity}
                  value={
                    row.online ? (
                      <span className="inline-flex min-h-7 items-center rounded-full bg-[color-mix(in_srgb,var(--success)_16%,transparent)] px-2.5 text-[11px] font-semibold text-success">
                        {copy.onlineBadge}
                      </span>
                    ) : (
                      <span className="inline-flex min-h-7 items-center rounded-full bg-inset px-2.5 text-[11px] font-semibold text-muted">
                        {copy.offlineBadge}
                      </span>
                    )
                  }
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
              <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs font-medium text-muted">
                    <th className="h-14 pl-4 pr-3 align-middle font-medium">
                      {copy.columns.customer}
                    </th>
                    <th className="h-14 pr-3 align-middle font-medium">
                      {copy.columns.username}
                    </th>
                    <th className="h-14 pr-3 align-middle font-medium">
                      {copy.columns.orders}
                    </th>
                    <th className="h-14 pr-3 align-middle font-medium">
                      {copy.columns.spent}
                    </th>
                    <th className="h-14 pr-3 align-middle font-medium">
                      {copy.columns.lastOrder}
                    </th>
                    <th className="h-14 pr-3 align-middle font-medium">
                      {copy.columns.activity}
                    </th>
                    <th className="h-14 pr-4 align-middle font-medium">
                      {copy.columns.status}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paged.items.map((row) => (
                    <tr
                      key={row.id}
                      className="cursor-pointer align-middle transition-colors hover:bg-inset/40"
                      onClick={() =>
                        router.push(`/dashboard/customers/${row.id}`)
                      }
                    >
                      <td className="py-5 pl-4 pr-3 align-middle text-sm font-medium text-ink">
                        {formatEmptyCell(row.name)}
                      </td>
                      <td className="py-5 pr-3 align-middle text-sm text-muted">
                        {formatEmptyCell(row.username)}
                      </td>
                      <td className="py-5 pr-3 align-middle text-sm tabular-nums text-ink">
                        {row.orders}
                      </td>
                      <td className="py-5 pr-3 align-middle text-sm font-semibold tabular-nums text-ink">
                        {formatUzs(row.spent)}
                        {copy.currencySuffix}
                      </td>
                      <td className="py-5 pr-3 align-middle text-sm text-muted">
                        {formatEmptyCell(row.lastOrder)}
                      </td>
                      <td className="py-5 pr-3 align-middle">
                        {row.online ? (
                          <span className="inline-flex min-h-7 items-center rounded-full bg-[color-mix(in_srgb,var(--success)_16%,transparent)] px-2.5 text-[11px] font-semibold text-success">
                            {copy.onlineBadge}
                          </span>
                        ) : (
                          <span className="inline-flex min-h-7 items-center rounded-full bg-inset px-2.5 text-[11px] font-semibold text-muted">
                            {copy.offlineBadge}
                          </span>
                        )}
                      </td>
                      <td className="py-5 pr-4 align-middle">
                        <span
                          className={cn(
                            "inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-semibold",
                            statusTone[row.status],
                          )}
                        >
                          {copy.statuses[row.status]}
                        </span>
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
