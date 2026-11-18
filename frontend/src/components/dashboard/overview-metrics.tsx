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

  const items = metrics
    ? [
        {
          key: "orders",
          label: labels.orders.label,
          value: String(metrics.orders_count),
          delta: metrics.orders_delta_pct,
        },
        {
          key: "revenue",
          label: labels.revenue.label,
          value: `${formatUzs(metrics.revenue)}${labels.revenue.suffix}`,
          delta: metrics.revenue_delta_pct,
        },
        {
          key: "customers",
          label: labels.customers.label,
          value: String(metrics.customers_count),
          delta: metrics.customers_delta_pct,
        },
        {
          key: "products",
          label: labels.products.label,
          value: String(metrics.products_count),
          delta: undefined as string | undefined,
        },
      ]
    : [
        {
          key: "orders",
          label: labels.orders.label,
          value: labels.orders.value,
          delta: labels.orders.delta,
        },
        {
          key: "revenue",
          label: labels.revenue.label,
          value: `${formatUzs(labels.revenue.amount)}${labels.revenue.suffix}`,
          delta: labels.revenue.delta,
        },
        {
          key: "customers",
          label: labels.customers.label,
          value: labels.customers.value,
          delta: labels.customers.delta,
        },
        {
          key: "products",
          label: labels.products.label,
          value: labels.products.value,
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
              item.key === "revenue" ? "text-base sm:text-lg" : "text-xl sm:text-2xl",
            )}
          >
            {item.value}
          </p>
          <MetricDelta value={item.delta} />
        </div>
      ))}
    </div>
  );
}
