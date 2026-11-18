"use client";

import { OverviewAside } from "@/components/dashboard/overview-aside";
import { OverviewMetrics } from "@/components/dashboard/overview-metrics";
import { QueryError } from "@/components/dashboard/query-error";
import { RecentOrders } from "@/components/dashboard/recent-orders";
import { SalesChart } from "@/components/dashboard/sales-chart";
import { DashboardPageSkeleton } from "@/components/ui/skeleton";
import type { DashboardCopy } from "@/content/dashboard/messages";
import { fetchOverview } from "@/lib/api-queries";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { QUERY_KEYS } from "@/lib/query-cache";
import type { Locale } from "@/types/landing";

type OverviewViewProps = {
  copy: DashboardCopy;
  locale: Locale;
};

export function OverviewView({ copy, locale }: OverviewViewProps) {
  const { data, loading, error, reload } = useCachedQuery(
    QUERY_KEYS.overview("7d"),
    () => fetchOverview("7d"),
    { staleMs: 45_000 },
  );

  if (loading && !data) {
    return <DashboardPageSkeleton label="Loading overview" />;
  }

  if (error && !data) {
    return <QueryError error={error} onRetry={() => void reload()} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <OverviewMetrics copy={copy} metrics={data?.metrics ?? null} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_17.5rem] xl:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <SalesChart
            copy={copy}
            locale={locale}
            chart={data?.sales_chart ?? null}
          />
          <RecentOrders
            copy={copy}
            locale={locale}
            orders={data?.recent_orders ?? null}
          />
        </div>
        <OverviewAside
          copy={copy}
          locale={locale}
          bot={data?.bot ?? null}
          conversionPct={data?.conversion_pct ?? null}
          conversionDeltaPct={data?.conversion_delta_pct ?? null}
          conversionFunnel={data?.conversion_funnel ?? null}
        />
      </div>
    </div>
  );
}
