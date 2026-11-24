"use client";

import { useState } from "react";

import { OverviewAside } from "@/components/dashboard/overview-aside";
import { OverviewMetrics } from "@/components/dashboard/overview-metrics";
import { QueryError } from "@/components/dashboard/query-error";
import { RecentOrders } from "@/components/dashboard/recent-orders";
import { SalesChart } from "@/components/dashboard/sales-chart";
import { DashboardPageSkeleton } from "@/components/ui/skeleton";
import type { DashboardCopy } from "@/content/dashboard/messages";
import {
  fetchOverview,
  fetchPlatformOverview,
} from "@/lib/api-queries";
import { useIsPlatformAdmin } from "@/lib/dashboard-identity";
import { usePlatformQueriesEnabled } from "@/lib/dashboard-gate";
import { usePlatformStoreScope } from "@/lib/use-platform-store-scope";
import { useStoreQueriesEnabled } from "@/lib/dashboard-gate";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { useUserTimezone } from "@/components/dashboard/user-timezone-provider";
import { QUERY_KEYS } from "@/lib/query-cache";
import type { PeriodKey } from "@/lib/table-filters";
import type { OverviewResponse } from "@/types/api";
import type { Locale } from "@/types/landing";

type OverviewViewProps = {
  copy: DashboardCopy;
  locale: Locale;
};

/** Zeroed shell while plan/market gates block store APIs. */
const EMPTY_OVERVIEW: OverviewResponse = {
  metrics: {
    orders_count: 0,
    orders_delta_pct: "0",
    revenue: "0",
    revenue_delta_pct: "0",
    customers_count: 0,
    customers_delta_pct: "0",
    visitors_count: 0,
    visitors_delta_pct: "0%",
  },
  sales_chart: { labels: [], values: [] },
  recent_orders: [],
  bot: { is_running: false, username: null },
  conversion_pct: "0",
  conversion_delta_pct: "0%",
  conversion_funnel: [
    { key: "visitors", count: 0, percent: 0 },
    { key: "viewed", count: 0, percent: 0 },
    { key: "cart", count: 0, percent: 0 },
    { key: "ordered", count: 0, percent: 0 },
    { key: "completed", count: 0, percent: 0 },
  ],
  conversion_clients_total: 0,
};

export function OverviewView({ copy, locale }: OverviewViewProps) {
  const storeQueriesEnabled = useStoreQueriesEnabled();
  const platformQueriesEnabled = usePlatformQueriesEnabled();
  const isPlatformAdmin = useIsPlatformAdmin();
  const { storeId: platformStoreId } = usePlatformStoreScope();
  const [period, setPeriod] = useState<PeriodKey>("7d");
  const reportingTz = useUserTimezone();
  const apiPeriod = period === "all" ? "90d" : period;
  const overviewKey = isPlatformAdmin
    ? `platform:overview:${apiPeriod}:${platformStoreId ?? "all"}:${reportingTz}`
    : QUERY_KEYS.overview(apiPeriod, reportingTz);
  const { data, loading, error, reload } = useCachedQuery(
    overviewKey,
    () =>
      isPlatformAdmin
        ? fetchPlatformOverview(apiPeriod, platformStoreId)
        : fetchOverview(apiPeriod),
    { staleMs: 45_000, platformScope: isPlatformAdmin },
  );

  const queriesReady = isPlatformAdmin
    ? platformQueriesEnabled
    : storeQueriesEnabled;
  const display = data ?? (!queriesReady ? EMPTY_OVERVIEW : undefined);

  if (!display) {
    if (error) {
      return (
        <QueryError
          error={error}
          message={copy.errors.loadFailed}
          retryLabel={copy.errors.retry}
          onRetry={() => void reload()}
        />
      );
    }
    return <DashboardPageSkeleton label="Loading overview" />;
  }

  const aside = (
    <OverviewAside
      copy={copy}
      locale={locale}
      hideMerchantChrome={isPlatformAdmin}
      bot={display?.bot ?? null}
      conversionPct={display?.conversion_pct ?? null}
      conversionDeltaPct={display?.conversion_delta_pct ?? null}
      conversionFunnel={display?.conversion_funnel ?? []}
      conversionClientsTotal={display?.conversion_clients_total ?? null}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      <OverviewMetrics copy={copy} metrics={display?.metrics ?? null} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_17.5rem] xl:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <SalesChart
            copy={copy}
            locale={locale}
            chart={display?.sales_chart ?? null}
            period={period}
            onPeriodChange={setPeriod}
          />
          {/* After chart on mobile/sm; sidebar column on xl. */}
          <div className="xl:hidden">{aside}</div>
          <RecentOrders
            copy={copy}
            locale={locale}
            orders={display?.recent_orders ?? []}
          />
        </div>
        <div className="hidden xl:block">{aside}</div>
      </div>
    </div>
  );
}
