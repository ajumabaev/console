"use client";

import { LocalizedLink } from "@/components/ui/localized-link";
import { TableEmptyState } from "@/components/dashboard/table-empty-state";
import { DASHBOARD_NAV_ICONS } from "@/components/dashboard/dashboard-nav";
import type { DashboardCopy, OrderStatusKey } from "@/content/dashboard/messages";
import { cn } from "@/lib/cn";
import { formatUzs } from "@/lib/format";
import { warmDashboardRoute } from "@/lib/warm-dashboard-data";
import type { OrderListItem } from "@/types/api";
import type { Locale } from "@/types/landing";

type RecentOrdersProps = {
  copy: DashboardCopy;
  locale: Locale;
  /** `null` = still using design mock; array (even empty) = real API data. */
  orders?: OrderListItem[] | null;
};

const statusTone: Record<OrderStatusKey, string> = {
  processing: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  completed: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  cancelled: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
};

const DEFAULT_TONE: OrderStatusKey = "processing";

export function RecentOrders({ copy, locale: _locale, orders }: RecentOrdersProps) {
  void _locale;
  const { recentOrders } = copy;
  const ordersHref = "/dashboard/orders";
  const warm = () => warmDashboardRoute(ordersHref);
  const fromApi = orders != null;

  const rows = fromApi
    ? orders.slice(0, 5).map((row) => ({
        id: row.number,
        customer: row.customer_name,
        amount: row.total,
        status: (row.status in statusTone
          ? row.status
          : DEFAULT_TONE) as OrderStatusKey,
      }))
    : recentOrders.rows.slice(0, 5);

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

      {fromApi && rows.length === 0 ? (
        <TableEmptyState
          icon={DASHBOARD_NAV_ICONS.orders}
          title={recentOrders.emptyTitle}
          description={recentOrders.emptyDescription}
          className="bg-transparent px-4 py-10 sm:py-12"
        />
      ) : (
        <div className="overflow-x-auto">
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
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="py-5 pr-3 text-xs font-semibold tabular-nums text-ink sm:text-sm">
                    {row.id}
                  </td>
                  <td className="py-5 pr-3 text-xs text-ink sm:text-sm">
                    {row.customer}
                  </td>
                  <td className="py-5 pr-3 text-xs font-medium tabular-nums text-ink sm:text-sm">
                    {formatUzs(row.amount)}
                  </td>
                  <td className="py-5">
                    <span
                      className={cn(
                        "inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-semibold",
                        statusTone[row.status],
                      )}
                    >
                      {recentOrders.statuses[row.status]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
