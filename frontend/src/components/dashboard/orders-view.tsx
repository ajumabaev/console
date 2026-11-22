"use client";

import { Check, Clock3, Download, X } from "lucide-react";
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
import { getExportModalCopy } from "@/content/dashboard/export";
import { getFilterCopy } from "@/content/dashboard/filters";
import type { OrderStatusKey } from "@/content/dashboard/messages";
import {
  formatOrderProductsSummary,
  type OrdersPageCopy,
  type OrdersStatusFilter,
} from "@/content/dashboard/orders";
import {
  fetchOrdersList,
  fetchPlatformOrdersList,
} from "@/lib/api-queries";
import { StoreScopeFilter } from "@/components/dashboard/store-scope-filter";
import { useIsPlatformAdmin } from "@/lib/dashboard-identity";
import { usePlatformStoreScope } from "@/lib/use-platform-store-scope";
import { cn } from "@/lib/cn";
import { warmDashboardRoute } from "@/lib/warm-dashboard-data";
import {
  daysAgoFromIso,
  mapOrderRow,
  type OrderRow,
} from "@/lib/dashboard-mappers";
import type { ExportColumn, ExportRow } from "@/lib/export-download";
import { formatEmptyCell, formatOrderRef, formatUzs } from "@/lib/format";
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

type MenuKey = "period" | "status" | "store" | null;

const PAGE_SIZE = 6;

const statusTone: Record<OrderStatusKey, string> = {
  new: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  confirmed: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  assembling: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  delivering: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  completed: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  cancelled: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
};

const StatusIcon = {
  new: Clock3,
  confirmed: Clock3,
  assembling: Clock3,
  delivering: Clock3,
  completed: Check,
  cancelled: X,
} as const;

export function OrdersView({ copy, locale }: OrdersViewProps) {
  const router = useLocalizedRouter();
  const isPlatformAdmin = useIsPlatformAdmin();
  const { storeId: platformStoreId } = usePlatformStoreScope();
  const ordersKey = isPlatformAdmin
    ? `platform:orders:${platformStoreId ?? "all"}`
    : QUERY_KEYS.orders;
  const { data, loading, error, reload } = useCachedQuery(
    ordersKey,
    () =>
      isPlatformAdmin
        ? fetchPlatformOrdersList({
            store_id: platformStoreId ?? undefined,
            page: 1,
            page_size: 100,
          })
        : fetchOrdersList(),
    { staleMs: 45_000, platformScope: isPlatformAdmin },
  );
  const filters = useMemo(() => getFilterCopy(locale), [locale]);
  const exportCopy = useMemo(() => getExportModalCopy(locale), [locale]);
  const [status, setStatus] = useState<OrdersStatusFilter>("all");
  const [period, setPeriod] = useState<PeriodKey>("7d");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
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
      ...([
        "new",
        "confirmed",
        "assembling",
        "delivering",
        "completed",
        "cancelled",
      ] as OrderStatusKey[]).map((value) => ({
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
            />
            <FilterMenu
              label={statusButtonLabel}
              sheetTitle={filters.sheetStatus}
              value={status}
              options={statusOptions}
              open={openMenu === "status"}
              onOpenChange={(next) => setOpenMenu(next ? "status" : null)}
              onChange={(value) => setStatus(value as OrdersStatusFilter)}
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
          icon={DASHBOARD_NAV_ICONS.orders}
          title={copy.empty.title}
          description={copy.empty.description}
        />
      ) : (
        <>
          <MobileTableCardList>
            {paged.items.map((row) => {
              const Icon = StatusIcon[row.status];
              const productLines = row.products.length;
              const productUnits = row.products.reduce(
                (sum, p) => sum + p.qty,
                0,
              );
              const productsSummary = formatOrderProductsSummary(
                productLines,
                productUnits,
                locale,
              );
              return (
                <MobileTableCard
                  key={row.id}
                  title={formatMobileCardTitle(copy.cardTitle, row.id)}
                  onMouseEnter={() =>
                    warmDashboardRoute(`/dashboard/orders/${row.orderId}`)
                  }
                  onFocus={() =>
                    warmDashboardRoute(`/dashboard/orders/${row.orderId}`)
                  }
                  onClick={() =>
                    router.push(`/dashboard/orders/${row.orderId}`)
                  }
                >
                  <MobileTableDetailRow
                    label={copy.columns.id}
                    value={
                      <span className="font-semibold tabular-nums">
                        {formatOrderRef(row.id)}
                      </span>
                    }
                  />
                  <MobileTableDetailRow
                    label={copy.columns.customer}
                    value={row.customer}
                  />
                  <MobileTableDetailRow
                    label={copy.columns.products}
                    value={
                      <span className="tabular-nums text-muted">
                        {productsSummary}
                      </span>
                    }
                  />
                  <MobileTableDetailRow
                    label={copy.columns.amount}
                    value={
                      <span className="font-semibold tabular-nums">
                        {formatUzs(row.amount)}
                        {copy.currencySuffix}
                      </span>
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
                  <MobileTableDetailRow
                    label={copy.columns.date}
                    value={row.date}
                  />
                </MobileTableCard>
              );
            })}
          </MobileTableCardList>
          <section className="hidden overflow-hidden rounded-2xl bg-surface lg:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[48rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs font-medium text-muted">
                    <th className="h-14 pl-4 pr-3 align-middle font-medium">
                      {copy.columns.id}
                    </th>
                    <th className="h-14 pr-3 align-middle font-medium">
                      {copy.columns.customer}
                    </th>
                    <th className="h-14 pr-3 align-middle font-medium">
                      {copy.columns.products}
                    </th>
                    <th className="h-14 pr-3 align-middle font-medium">
                      {copy.columns.amount}
                    </th>
                    <th className="h-14 pr-3 align-middle font-medium">
                      {copy.columns.status}
                    </th>
                    <th className="h-14 pr-4 align-middle font-medium">
                      {copy.columns.date}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paged.items.map((row) => {
                    const Icon = StatusIcon[row.status];
                    const productLines = row.products.length;
                    const productUnits = row.products.reduce(
                      (sum, p) => sum + p.qty,
                      0,
                    );
                    const productsSummary = formatOrderProductsSummary(
                      productLines,
                      productUnits,
                      locale,
                    );
                    const visibleProducts = row.products.slice(0, 2);
                    const productsOverflow =
                      productLines - visibleProducts.length;

                    return (
                      <tr
                        key={row.id}
                        className="cursor-pointer align-middle transition-colors hover:bg-inset/40"
                        onMouseEnter={() =>
                          warmDashboardRoute(
                            `/dashboard/orders/${row.orderId}`,
                          )
                        }
                        onClick={() =>
                          router.push(`/dashboard/orders/${row.orderId}`)
                        }
                      >
                        <td className="py-5 pl-4 pr-3 text-xs font-semibold tabular-nums text-ink sm:text-sm">
                          {formatOrderRef(row.id)}
                        </td>
                        <td className="py-5 pr-3 text-sm font-medium text-ink">
                          {formatEmptyCell(row.customer)}
                        </td>
                        <td className="py-5 pr-3">
                          <div className="flex min-w-0 items-center gap-2">
                            {productLines > 0 ? (
                              <div className="flex shrink-0 -space-x-2">
                                {visibleProducts.map((product, index) => {
                                  const imageUrl = product.image_url;
                                  const letter =
                                    product.name.trim().slice(0, 1) || "?";
                                  return imageUrl ? (
                                    <img
                                      key={`${row.id}-${product.name}-${index}`}
                                      src={imageUrl}
                                      alt=""
                                      title={product.name}
                                      className="h-8 w-8 rounded-full object-cover ring-2 ring-surface"
                                      aria-hidden
                                    />
                                  ) : (
                                    <span
                                      key={`${row.id}-${product.name}-${index}`}
                                      title={product.name}
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold text-white ring-2 ring-surface"
                                      style={{
                                        backgroundColor: product.tone,
                                      }}
                                    >
                                      {letter}
                                    </span>
                                  );
                                })}
                                {productsOverflow > 0 ? (
                                  <span
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-inset text-xs font-semibold text-muted ring-2 ring-surface"
                                    aria-hidden
                                  >
                                    +{productsOverflow}
                                  </span>
                                ) : null}
                              </div>
                            ) : null}
                            <span className="min-w-0 truncate text-xs tabular-nums text-muted">
                              {productsSummary}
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
                        <td className="py-5 pr-4 text-xs text-muted sm:text-sm">
                          {row.date}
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
