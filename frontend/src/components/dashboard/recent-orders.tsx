"use client";

import { LocalizedLink, useLocalizedRouter } from "@/components/ui/localized-link";
import {
  formatMobileCardTitle,
  MobileTableCard,
  MobileTableCardList,
  MobileTableDetailRow,
} from "@/components/dashboard/mobile-table-cards";
import { TableEmptyState } from "@/components/dashboard/table-empty-state";
import { DASHBOARD_NAV_ICONS } from "@/components/dashboard/dashboard-nav";
import type { DashboardCopy, OrderStatusKey } from "@/content/dashboard/messages";
import { cn } from "@/lib/cn";
import { formatOrderRef, formatUzs } from "@/lib/format";
import { warmDashboardRoute } from "@/lib/warm-dashboard-data";
import { normalizeOrderStatus } from "@/lib/order-status";
import type { OrderListItem } from "@/types/api";
import type { Locale } from "@/types/landing";

type RecentOrdersProps = {
  copy: DashboardCopy;
  locale: Locale;
  /** Real API rows; omit/null/empty → empty state (no demo rows). */
  orders?: OrderListItem[] | null;
};

const statusTone: Record<OrderStatusKey, string> = {
  new: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  confirmed: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  assembling: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  delivering: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  completed: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  cancelled: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
};

export function RecentOrders({ copy, locale: _locale, orders }: RecentOrdersProps) {
  void _locale;
  const router = useLocalizedRouter();
  const { recentOrders } = copy;
  const ordersHref = "/dashboard/orders";
  const warm = () => warmDashboardRoute(ordersHref);

  const rows = (orders ?? []).slice(0, 5).map((row) => ({
    orderId: row.id,
    number: row.number,
    customer: row.customer_name,
    amount: row.total,
    status: normalizeOrderStatus(row.status),
  }));

  return (
    <section className="rounded-2xl bg-surface p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink sm:text-base">
          {recentOrders.title}
        </h2>
        <LocalizedLink
          href={ordersHref}
          prefetch
          onPointerEnter={warm}
          onFocus={warm}
          className="inline-flex min-h-10 items-center rounded-full bg-inset px-3 text-xs font-medium text-muted transition-colors hover:text-ink"
        >
          {recentOrders.viewAll}
        </LocalizedLink>
      </div>

      {rows.length === 0 ? (
        <TableEmptyState
          icon={DASHBOARD_NAV_ICONS.orders}
          title={recentOrders.emptyTitle}
          description={recentOrders.emptyDescription}
          className="bg-transparent px-4 py-10 sm:py-12"
        />
      ) : (
        <>
          <MobileTableCardList tone="inset">
            {rows.map((row) => {
              const href = `/dashboard/orders/${row.orderId}`;
              return (
                <MobileTableCard
                  key={`${row.orderId}-${row.number}`}
                  title={formatMobileCardTitle(
                    recentOrders.cardTitle,
                    row.number,
                  )}
                  onClick={() => router.push(href)}
                >
                  <MobileTableDetailRow
                    label={recentOrders.columns.id}
                    value={
                      <span className="font-semibold tabular-nums">
                        {formatOrderRef(row.number)}
                      </span>
                    }
                  />
                  <MobileTableDetailRow
                    label={recentOrders.columns.customer}
                    value={row.customer}
                  />
                  <MobileTableDetailRow
                    label={recentOrders.columns.amount}
                    value={
                      <span className="font-medium tabular-nums">
                        {formatUzs(row.amount)}
                      </span>
                    }
                  />
                  <MobileTableDetailRow
                    label={recentOrders.columns.status}
                    value={
                      <span
                        className={cn(
                          "inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-semibold",
                          statusTone[row.status],
                        )}
                      >
                        {recentOrders.statuses[row.status]}
                      </span>
                    }
                  />
                </MobileTableCard>
              );
            })}
          </MobileTableCardList>
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full min-w-[28rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-medium text-muted">
                  <th className="pb-4 pr-3 font-medium">{recentOrders.columns.id}</th>
                  <th className="pb-4 pr-3 font-medium">
                    {recentOrders.columns.customer}
                  </th>
                  <th className="pb-4 pr-3 font-medium">
                    {recentOrders.columns.amount}
                  </th>
                  <th className="pb-4 font-medium">{recentOrders.columns.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => {
                  const href = `/dashboard/orders/${row.orderId}`;
                  const warmRow = () => warmDashboardRoute(href);
                  return (
                    <tr key={`${row.orderId}-${row.number}`} className="group">
                      <td className="p-0">
                        <LocalizedLink
                          href={href}
                          prefetch
                          onPointerEnter={warmRow}
                          onFocus={warmRow}
                          className="block py-5 pr-3 text-xs font-semibold tabular-nums text-ink transition-colors group-hover:text-accent sm:text-sm"
                        >
                          {formatOrderRef(row.number)}
                        </LocalizedLink>
                      </td>
                      <td className="p-0">
                        <LocalizedLink
                          href={href}
                          prefetch
                          tabIndex={-1}
                          onPointerEnter={warmRow}
                          className="block py-5 pr-3 text-xs text-ink sm:text-sm"
                        >
                          {row.customer}
                        </LocalizedLink>
                      </td>
                      <td className="p-0">
                        <LocalizedLink
                          href={href}
                          prefetch
                          tabIndex={-1}
                          onPointerEnter={warmRow}
                          className="block py-5 pr-3 text-xs font-medium tabular-nums text-ink sm:text-sm"
                        >
                          {formatUzs(row.amount)}
                        </LocalizedLink>
                      </td>
                      <td className="p-0">
                        <LocalizedLink
                          href={href}
                          prefetch
                          tabIndex={-1}
                          onPointerEnter={warmRow}
                          className="flex py-5"
                        >
                          <span
                            className={cn(
                              "inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-semibold",
                              statusTone[row.status],
                            )}
                          >
                            {recentOrders.statuses[row.status]}
                          </span>
                        </LocalizedLink>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
