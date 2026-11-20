import { MetricDelta } from "@/components/dashboard/metric-delta";
import type { DashboardCopy } from "@/content/dashboard/messages";
import { cn } from "@/lib/cn";
import { formatUzs } from "@/lib/format";
import type { OverviewMetrics as OverviewMetricsData } from "@/types/api";

type OverviewMetricsProps = {
  copy: DashboardCopy;
  metrics?: OverviewMetricsData | null;
};

export function OverviewMetrics({ copy, metrics }: OverviewMetricsProps) {
  const labels = copy.metrics;

  const items = [
    {
      key: "orders",
      label: labels.orders.label,
      value: String(metrics?.orders_count ?? 0),
      delta: metrics?.orders_delta_pct ?? "0%",
    },
    {
      key: "revenue",
      label: labels.revenue.label,
      value: `${formatUzs(metrics?.revenue ?? "0")}${labels.revenue.suffix}`,
      delta: metrics?.revenue_delta_pct ?? "0%",
    },
    {
      key: "customers",
      label: labels.customers.label,
      value: String(metrics?.customers_count ?? 0),
      delta: metrics?.customers_delta_pct ?? "0%",
    },
    {
      key: "products",
      label: labels.products.label,
      value: String(metrics?.products_count ?? 0),
      delta: undefined as string | undefined,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.key}
          className="rounded-2xl bg-surface p-4 transition-colors duration-200"
        >
          <p className="text-xs font-medium text-muted">{item.label}</p>
          <p
            className={cn(
              "mt-1 font-semibold tabular-nums tracking-tight text-ink",
              item.key === "revenue"
                ? "text-base sm:text-lg"
                : "text-xl sm:text-2xl",
            )}
          >
            {item.value}
          </p>
          {item.delta != null ? <MetricDelta value={item.delta} /> : null}
        </div>
      ))}
    </div>
  );
}
