import { MetricDelta } from "@/components/dashboard/metric-delta";
import type { DashboardCopy } from "@/content/dashboard/messages";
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
      key: "visitors",
      label: labels.visitors.label,
      value: String(metrics?.visitors_count ?? 0),
      delta: metrics?.visitors_delta_pct ?? "0%",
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
          <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-ink sm:text-2xl">
            {item.value}
          </p>
          {item.delta != null ? (
            <MetricDelta value={item.delta} hideNegative />
          ) : null}
        </div>
      ))}
    </div>
  );
}
