"use client";

import {
  BarChart3,
  Calendar,
  Package,
  ShoppingBag,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";

import { FilterMenu } from "@/components/dashboard/filter-menu";
import { MetricDelta } from "@/components/dashboard/metric-delta";
import { PanelEmptyState } from "@/components/dashboard/panel-empty-state";
import { QueryError } from "@/components/dashboard/query-error";
import { TrendChart } from "@/components/dashboard/trend-chart";
import { LocalizedLink } from "@/components/ui/localized-link";
import { DashboardPageSkeleton } from "@/components/ui/skeleton";
import {
  CUSTOMER_SERIES_ORDER,
  GRANULARITY_ORDER,
  PRODUCT_TABLE_ORDER,
  type AnalyticsCustomerSeriesKey,
  type AnalyticsGranularity,
  type AnalyticsPageCopy,
  type AnalyticsProductTableKey,
  type AnalyticsSalesStatusKey,
  type AnalyticsTabKey,
} from "@/content/dashboard/analytics";
import { getFilterCopy } from "@/content/dashboard/filters";
import {
  fetchAnalyticsCustomers,
  fetchAnalyticsOverview,
  fetchAnalyticsProducts,
  fetchAnalyticsSales,
} from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import {
  deltaToneClass,
  formatPercentLabel,
  formatSignedPercentLabel,
  formatUzs,
} from "@/lib/format";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { QUERY_KEYS } from "@/lib/query-cache";
import { PERIOD_ORDER, type PeriodKey } from "@/lib/table-filters";
import { useDashboardTab } from "@/lib/use-dashboard-tab";
import { warmDashboardRoute } from "@/lib/warm-dashboard-data";
import type { OrderStatus } from "@/types/api";
import type { Locale } from "@/types/landing";

type AnalyticsViewProps = {
  copy: AnalyticsPageCopy;
  locale: Locale;
  initialTab?: string | null;
};

const TAB_ORDER = ["overview", "sales", "products", "customers"] as const satisfies readonly AnalyticsTabKey[];

const SALES_STATUS_TONE: Record<AnalyticsSalesStatusKey, string> = {
  completed: "#22c55e",
  processing: "#eab308",
  shipping: "#f97316",
  cancelled: "#ef4444",
};

function buildDonutGradient(
  slices: Array<{ percent: number; tone: string }>,
): string {
  const total = slices.reduce((sum, item) => sum + item.percent, 0);
  if (slices.length === 0 || total <= 0) {
    return "color-mix(in srgb, var(--muted) 28%, transparent) 0% 100%";
  }
  let start = 0;
  return slices
    .map((item) => {
      const end = start + item.percent;
      const slice = `${item.tone} ${start}% ${end}%`;
      start = end;
      return slice;
    })
    .join(", ");
}

const statusBadgeTone: Record<OrderStatus, string> = {
  completed: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  processing: "bg-[color-mix(in_srgb,#eab308_18%,transparent)] text-[#ca8a04] dark:text-[#eab308]",
  cancelled: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
};

const DEFAULT_CATEGORY_TONES = ["#22c55e", "#3b82f6", "#eab308", "#a855f7", "#71717a"];

function toneFromName(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  const palette = ["#71717a", "#22c55e", "#3b82f6", "#eab308", "#ef4444", "#a855f7"];
  return palette[hash % palette.length] ?? "#71717a";
}

function chartIsEmpty(labels: string[], values: number[]): boolean {
  return labels.length === 0 || values.length === 0;
}

function formatShortDate(iso: string, locale: Locale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const localeTag = locale === "uz" ? "uz-UZ" : locale === "ru" ? "ru-RU" : "en-GB";
  let timeZone: string | undefined;
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    timeZone = undefined;
  }
  return date.toLocaleDateString(localeTag, {
    day: "numeric",
    month: "short",
    timeZone,
  });
}

function replaceDigitsInLabel(template: string, value: string | number): string {
  const formatted =
    typeof value === "number" ? formatUzs(String(value)) : formatUzs(value);
  // Only the number (+ thousand separators), never the space before the word.
  return template.replace(/\d+(?:[ \u00A0]\d{3})*/u, formatted);
}

function resolveKpiLabel(
  key: string,
  kpis: Array<{ key: string; label: string }>,
  salesStatuses?: Record<AnalyticsSalesStatusKey, string>,
): string {
  if (
    salesStatuses &&
    (key === "completed" || key === "cancelled" || key === "processing" || key === "shipping")
  ) {
    return salesStatuses[key as AnalyticsSalesStatusKey] ?? key;
  }
  return kpis.find((item) => item.key === key)?.label ?? key;
}

export function AnalyticsView({ copy, locale, initialTab }: AnalyticsViewProps) {
  const filters = useMemo(() => getFilterCopy(locale), [locale]);
  const [tab, setTab] = useDashboardTab(TAB_ORDER, "overview", initialTab);
  const [period, setPeriod] = useState<PeriodKey>("7d");
  const [periodOpen, setPeriodOpen] = useState(false);
  const [granularity, setGranularity] = useState<AnalyticsGranularity>("month");
  const [productTable, setProductTable] = useState<AnalyticsProductTableKey>("profitable");
  const [customerSeries, setCustomerSeries] =
    useState<AnalyticsCustomerSeriesKey>("new");
  const ordersHref = "/dashboard/orders";
  const productsHref = "/dashboard/products";
  const customersHref = "/dashboard/customers";
  const apiPeriod = period === "all" ? "90d" : period;

  const overviewQuery = useCachedQuery(
    tab === "overview" ? QUERY_KEYS.analyticsOverview(apiPeriod) : null,
    () => fetchAnalyticsOverview(apiPeriod),
    { staleMs: 45_000, enabled: tab === "overview" },
  );
  const salesQuery = useCachedQuery(
    tab === "sales" ? QUERY_KEYS.analyticsSales(apiPeriod, granularity) : null,
    () => fetchAnalyticsSales(apiPeriod, granularity),
    { staleMs: 45_000, enabled: tab === "sales" },
  );
  const productTableApi =
    productTable === "lowStock" ? "low_stock" : productTable;
  const productsQuery = useCachedQuery(
    tab === "products"
      ? QUERY_KEYS.analyticsProducts(apiPeriod, productTableApi)
      : null,
    () => fetchAnalyticsProducts(apiPeriod, productTableApi),
    { staleMs: 45_000, enabled: tab === "products" },
  );
  const customersQuery = useCachedQuery(
    tab === "customers"
      ? QUERY_KEYS.analyticsCustomers(apiPeriod, customerSeries)
      : null,
    () => fetchAnalyticsCustomers(apiPeriod, customerSeries),
    { staleMs: 45_000, enabled: tab === "customers" },
  );

  const activeQuery =
    tab === "overview"
      ? overviewQuery
      : tab === "sales"
        ? salesQuery
        : tab === "products"
          ? productsQuery
          : customersQuery;
  const { data, loading, error, reload } = activeQuery;

  const periodOptions = useMemo(
    () => PERIOD_ORDER.map((value) => ({ value, label: filters.periods[value] })),
    [filters.periods],
  );

  const sales = copy.sales;
  const products = copy.products;
  const customers = copy.customers;
  const overview = copy.overview;
  const apiOverview = overviewQuery.data;
  const apiSales = salesQuery.data;
  const apiProducts = productsQuery.data;
  const apiCustomers = customersQuery.data;

  const overviewChart = useMemo(() => {
    if (apiOverview == null) return null;
    const labels = apiOverview.dynamics.labels;
    const values = apiOverview.dynamics.series.map((v) => Number(v) || 0);
    return { labels, values };
  }, [apiOverview]);

  const salesChart = useMemo(() => {
    if (apiSales == null) return null;
    const labels = apiSales.dynamics.labels;
    const values = apiSales.dynamics.series.map((v) => Number(v) || 0);
    return { labels, values };
  }, [apiSales]);

  const productsChart = useMemo(() => {
    if (apiProducts == null) return null;
    const dynamics = apiProducts.dynamics;
    if (!dynamics) return { labels: [] as string[], values: [] as number[] };
    return {
      labels: dynamics.labels,
      values: dynamics.series.map((v) => Number(v) || 0),
    };
  }, [apiProducts]);

  const customersChart = useMemo(() => {
    if (apiCustomers == null) return null;
    if (apiCustomers.dynamics) {
      return {
        labels: apiCustomers.dynamics.labels,
        values: apiCustomers.dynamics.series.map((v) => Number(v) || 0),
      };
    }
    return {
      labels: apiCustomers.series.labels,
      values: apiCustomers.series.values.map((v) => Number(v) || 0),
    };
  }, [apiCustomers]);

  const overviewKpis = useMemo(() => {
    if (apiOverview == null) return [];
    return apiOverview.kpis.map((kpi) => {
      const copyKpi = overview.kpis.find((item) => item.key === kpi.key);
      return {
        key: kpi.key,
        label: resolveKpiLabel(kpi.key, overview.kpis),
        value: kpi.value,
        delta: kpi.delta,
        amount: kpi.amount ?? copyKpi?.amount,
      };
    });
  }, [apiOverview, overview.kpis]);

  const salesKpis = useMemo(() => {
    if (apiSales == null) return [];
    return apiSales.kpis.map((kpi) => {
      const copyKpi = sales.kpis.find((item) => item.key === kpi.key);
      return {
        key: kpi.key,
        label: resolveKpiLabel(kpi.key, sales.kpis, sales.recentStatuses),
        value: kpi.value,
        delta: kpi.delta,
        amount: kpi.amount ?? copyKpi?.amount,
        percent: copyKpi?.percent,
      };
    });
  }, [apiSales, sales.kpis, sales.recentStatuses]);

  const productKpis = useMemo(() => {
    if (apiProducts == null) return [];
    return apiProducts.kpis.map((kpi) => {
      const copyKpi = products.kpis.find((item) => item.key === kpi.key);
      return {
        key: kpi.key,
        label: resolveKpiLabel(kpi.key, products.kpis),
        value: kpi.value,
        delta: kpi.delta,
        amount: kpi.amount ?? copyKpi?.amount,
      };
    });
  }, [apiProducts, products.kpis]);

  const customerKpis = useMemo(() => {
    if (apiCustomers == null) return [];
    return apiCustomers.kpis.map((kpi) => {
      const copyKpi = customers.kpis.find((item) => item.key === kpi.key);
      return {
        key: kpi.key,
        label: resolveKpiLabel(kpi.key, customers.kpis),
        value: kpi.value,
        delta: kpi.delta,
        amount: kpi.amount ?? copyKpi?.amount,
        percent: copyKpi?.percent,
      };
    });
  }, [apiCustomers, customers.kpis]);

  const salesStatuses = useMemo(() => {
    const zeroBase = sales.statuses.map((item) => ({
      key: item.key,
      label: item.label,
      percent: 0,
      tone: SALES_STATUS_TONE[item.key] ?? item.tone,
    }));
    if (apiSales == null || apiSales.statuses.length === 0) return zeroBase;
    return apiSales.statuses.map((item) => {
      const copyStatus = sales.statuses.find((s) => s.key === item.key);
      return {
        key: item.key,
        label:
          copyStatus?.label ??
          sales.recentStatuses[item.key] ??
          item.key,
        percent: item.percent,
        tone: SALES_STATUS_TONE[item.key] ?? copyStatus?.tone ?? "#71717a",
      };
    });
  }, [apiSales, sales.recentStatuses, sales.statuses]);

  const salesStatusesTotal = useMemo(() => {
    const total = apiSales?.statuses_total ?? 0;
    return replaceDigitsInLabel(sales.statusesTotal, total);
  }, [apiSales, sales.statusesTotal]);

  const salesDonutGradient = useMemo(
    () => buildDonutGradient(salesStatuses),
    [salesStatuses],
  );

  const recentOrders = useMemo(() => {
    if (apiSales == null) return [];
    return apiSales.recent_orders.map((row) => ({
      id: row.number,
      customer: row.customer_name,
      amount: row.total,
      status: row.status,
      date: formatShortDate(row.created_at, locale),
    }));
  }, [apiSales, locale]);

  const overviewCategories = apiOverview?.categories ?? [];
  const overviewTopProducts = useMemo(() => {
    if (apiOverview == null) return [];
    return apiOverview.top_products.map((row) => ({
      name: row.name,
      qty: row.qty,
      revenue: row.revenue,
      tone: row.tone || toneFromName(row.name),
    }));
  }, [apiOverview]);

  const productCategories = useMemo(() => {
    if (apiProducts == null) return [];
    return apiProducts.categories.map((item, index) => ({
      label: item.label,
      percent: item.percent,
      tone: item.tone || DEFAULT_CATEGORY_TONES[index % DEFAULT_CATEGORY_TONES.length] || "#71717a",
    }));
  }, [apiProducts]);

  const productCategoriesGradient = useMemo(
    () => buildDonutGradient(productCategories),
    [productCategories],
  );

  const productCategoriesTotal = useMemo(() => {
    if (apiProducts == null) return "";
    if (apiProducts.categories_total != null) {
      return replaceDigitsInLabel(products.categoriesTotal, apiProducts.categories_total);
    }
    return products.categoriesTotal;
  }, [apiProducts, products.categoriesTotal]);

  const productTop = useMemo(() => {
    if (apiProducts == null) return [];
    return apiProducts.top.map((item) => ({
      name: item.name,
      sold: item.sold,
      tone: item.tone || toneFromName(item.name),
    }));
  }, [apiProducts]);

  const topSoldMax = Math.max(...productTop.map((item) => item.sold), 1);

  const productTableRows = useMemo(() => {
    if (apiProducts == null) return [];
    return apiProducts.table_rows.map((row) => ({
      name: row.name,
      sold: row.sold ?? 0,
      revenue: row.revenue ?? "0",
      stock: row.stock ?? 0,
      tone: toneFromName(row.name),
    }));
  }, [apiProducts]);

  const customerTypes = useMemo(() => {
    if (apiCustomers == null) return [];
    const types = apiCustomers.types ?? [];
    return types.map((item) => {
      const labelIndex =
        item.key === "new" ? 0 : item.key === "regular" ? 1 : item.key === "inactive" ? 2 : -1;
      const copyType = labelIndex >= 0 ? customers.types[labelIndex] : undefined;
      return {
        key: item.key,
        label: copyType?.label ?? item.key,
        percent: item.percent,
        tone: item.tone || copyType?.tone || "#71717a",
      };
    });
  }, [apiCustomers, customers.types]);

  const customerTypesGradient = useMemo(
    () => buildDonutGradient(customerTypes),
    [customerTypes],
  );

  const topCustomers = useMemo(() => {
    if (apiCustomers == null) return [];
    return (apiCustomers.top_customers ?? []).map((row) => ({
      name: row.name,
      initials: row.initials || row.name.slice(0, 1),
      tone: row.tone || toneFromName(row.name),
      orders: row.orders,
      spent: row.spent,
      avg: row.avg,
    }));
  }, [apiCustomers]);

  const overviewGrowth =
    apiOverview != null
      ? formatSignedPercentLabel(apiOverview.growth_pct)
      : overview.growthValue;
  const overviewRepeat =
    apiOverview != null
      ? formatPercentLabel(apiOverview.repeat_pct)
      : overview.repeatValue;
  const overviewConversion =
    apiOverview != null
      ? formatPercentLabel(apiOverview.conversion_pct)
      : overview.conversionValue;

  if (loading && !data) {
    return <DashboardPageSkeleton label="Loading analytics" />;
  }
  if (error && !data) {
    return <QueryError error={error} onRetry={() => void reload()} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {TAB_ORDER.map((key) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={cn(
                  "inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-accent text-on-accent"
                    : "bg-surface text-muted hover:text-ink",
                )}
              >
                {copy.tabs[key]}
              </button>
            );
          })}
        </div>
        <FilterMenu
          label={filters.periods[period]}
          value={period}
          options={periodOptions}
          open={periodOpen}
          onOpenChange={setPeriodOpen}
          onChange={(value) => setPeriod(value as PeriodKey)}
          icon={<Calendar className="h-4 w-4" strokeWidth={1.75} aria-hidden />}
        />
      </div>

      {tab === "overview" && apiOverview != null ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {overviewKpis.map((kpi) => (
              <div key={kpi.key} className="rounded-2xl bg-surface p-4">
                <p className="text-xs font-medium text-muted">{kpi.label}</p>
                <p
                  className={cn(
                    "mt-1 font-semibold tabular-nums tracking-tight text-ink",
                    kpi.amount ? "text-base sm:text-lg" : "text-xl sm:text-2xl",
                  )}
                >
                  {kpi.amount
                    ? `${formatUzs(kpi.value)}${copy.currencySuffix}`
                    : formatUzs(kpi.value)}
                </p>
                <MetricDelta value={kpi.delta} />
              </div>
            ))}
          </div>

          <div className="grid items-stretch gap-4 xl:grid-cols-[minmax(0,1fr)_11rem]">
            <section className="flex h-full flex-col rounded-2xl bg-surface p-4 sm:p-5">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-ink sm:text-base">
                  {overview.dynamicsTitle}
                </h2>
                <p className="mt-1 text-sm text-ink">
                  <span className="font-semibold tabular-nums">
                    {formatUzs(apiOverview.dynamics.value)}
                    {copy.currencySuffix}
                  </span>{" "}
                  <MetricDelta inline value={apiOverview.dynamics.delta} />
                </p>
              </div>
              {overviewChart && chartIsEmpty(overviewChart.labels, overviewChart.values) ? (
                <PanelEmptyState
                  icon={BarChart3}
                  title={copy.empty.chart.title}
                  description={copy.empty.chart.description}
                  className="min-h-[168px] flex-1 sm:min-h-[200px]"
                />
              ) : overviewChart ? (
                <TrendChart
                  className="min-h-[168px] w-full flex-1 sm:min-h-[200px]"
                  labels={overviewChart.labels}
                  values={overviewChart.values}
                  ariaLabel={overview.dynamicsTitle}
                />
              ) : null}
            </section>

            <div className="flex h-full min-h-0 flex-col gap-3">
              <div className="flex flex-1 flex-col justify-between rounded-2xl bg-surface px-4 py-3.5">
                <p className="text-xs font-medium text-muted">{overview.growthLabel}</p>
                <p
                  className={cn(
                    "py-1.5 text-2xl font-semibold tabular-nums tracking-tight",
                    deltaToneClass(overviewGrowth),
                  )}
                >
                  {overviewGrowth}
                </p>
                <p className="text-xs text-muted">{overview.growthHint}</p>
              </div>
              <div className="flex flex-1 flex-col justify-between rounded-2xl bg-surface px-4 py-3.5">
                <p className="text-xs font-medium text-muted">{overview.repeatLabel}</p>
                <p className="py-1.5 text-2xl font-semibold tabular-nums tracking-tight text-ink">
                  {overviewRepeat}
                </p>
                <p className="text-xs text-muted">{overview.repeatHint}</p>
              </div>
              <div className="flex flex-1 flex-col justify-between rounded-2xl bg-surface px-4 py-3.5">
                <p className="text-xs font-medium text-muted">{overview.conversionLabel}</p>
                <p className="py-1.5 text-2xl font-semibold tabular-nums tracking-tight text-ink">
                  {overviewConversion}
                </p>
                <p className="text-xs text-muted">{overview.conversionHint}</p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <section className="rounded-2xl bg-surface p-4 sm:p-5">
              <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">
                {overview.categoriesTitle}
              </h2>
              {overviewCategories.length === 0 ? (
                <PanelEmptyState
                  icon={Package}
                  title={copy.empty.categories.title}
                  description={copy.empty.categories.description}
                />
              ) : (
                <ul className="space-y-5">
                  {overviewCategories.map((item) => (
                    <li key={item.label}>
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                        <span className="text-muted">{item.label}</span>
                        <span className="font-medium tabular-nums text-ink">
                          {item.percent}%
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-inset">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${item.percent}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl bg-surface p-4 sm:p-5">
              <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">
                {overview.topProductsTitle}
              </h2>
              {overviewTopProducts.length === 0 ? (
                <PanelEmptyState
                  icon={Package}
                  title={copy.empty.topProducts.title}
                  description={copy.empty.topProducts.description}
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[20rem] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs font-medium text-muted">
                        <th className="pb-3 pr-3 font-medium">{overview.topColumns.product}</th>
                        <th className="pb-3 pr-3 font-medium">{overview.topColumns.qty}</th>
                        <th className="pb-3 font-medium">{overview.topColumns.revenue}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {overviewTopProducts.map((row) => (
                        <tr key={row.name}>
                          <td className="py-3.5 pr-3">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold text-white"
                                style={{ backgroundColor: row.tone }}
                                aria-hidden
                              >
                                {row.name.slice(0, 1)}
                              </span>
                              <span className="truncate text-sm font-medium text-ink">
                                {row.name}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 pr-3 text-sm tabular-nums text-ink">{row.qty}</td>
                          <td className="py-3.5 text-sm font-semibold tabular-nums text-ink">
                            {formatUzs(row.revenue)}
                            {copy.currencySuffix}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      ) : null}

      {tab === "products" && apiProducts != null ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {productKpis.map((kpi) => (
              <div key={kpi.key} className="rounded-2xl bg-surface p-4">
                <p className="text-xs font-medium text-muted">{kpi.label}</p>
                <p
                  className={cn(
                    "mt-1 font-semibold tabular-nums tracking-tight text-ink",
                    kpi.amount ? "text-base sm:text-lg" : "text-xl sm:text-2xl",
                  )}
                >
                  {kpi.amount
                    ? `${formatUzs(kpi.value)}${copy.currencySuffix}`
                    : formatUzs(kpi.value)}
                </p>
                <MetricDelta value={kpi.delta} />
              </div>
            ))}
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_17.5rem]">
            <section className="rounded-2xl bg-surface p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-ink sm:text-base">
                    {products.dynamicsTitle}
                  </h2>
                  <p className="mt-1 text-sm text-ink">
                    <span className="font-semibold tabular-nums">
                      {formatUzs(apiProducts.dynamics?.value ?? "0")}
                    </span>{" "}
                    <MetricDelta inline value={apiProducts.dynamics?.delta ?? "0%"} />
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {GRANULARITY_ORDER.map((key) => {
                    const active = granularity === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setGranularity(key)}
                        className={cn(
                          "inline-flex h-8 items-center rounded-full px-3 text-xs font-medium transition-colors",
                          active
                            ? "bg-accent text-on-accent"
                            : "bg-inset text-muted hover:text-ink",
                        )}
                      >
                        {sales.granularity[key]}
                      </button>
                    );
                  })}
                </div>
              </div>
              {productsChart && chartIsEmpty(productsChart.labels, productsChart.values) ? (
                <PanelEmptyState
                  icon={BarChart3}
                  title={copy.empty.chart.title}
                  description={copy.empty.chart.description}
                  className="h-[168px] sm:h-[200px]"
                />
              ) : productsChart ? (
                <TrendChart
                  className="h-[168px] w-full sm:h-[200px]"
                  labels={productsChart.labels}
                  values={productsChart.values}
                  ariaLabel={products.dynamicsTitle}
                />
              ) : null}
            </section>

            <section className="rounded-2xl bg-surface p-4 sm:p-5">
              <h2 className="text-sm font-semibold text-ink">{products.categoriesTitle}</h2>
              {productCategories.length === 0 ? (
                <PanelEmptyState
                  icon={Package}
                  title={copy.empty.productCategories.title}
                  description={copy.empty.productCategories.description}
                  className="mt-4"
                />
              ) : (
                <>
                  <div className="mt-5 flex justify-center">
                    <div
                      className="relative h-36 w-36 rounded-full"
                      style={{ background: `conic-gradient(${productCategoriesGradient})` }}
                      aria-hidden
                    >
                      <div className="absolute inset-5 rounded-full bg-surface" />
                      <div className="absolute inset-0 flex items-center justify-center px-3 text-center">
                        <p className="text-sm font-semibold tabular-nums text-ink">
                          {productCategoriesTotal}
                        </p>
                      </div>
                    </div>
                  </div>
                  <ul className="mt-5 space-y-2">
                    {productCategories.map((item) => (
                      <li
                        key={item.label}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="inline-flex items-center gap-2 text-muted">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: item.tone }}
                            aria-hidden
                          />
                          {item.label}
                        </span>
                        <span className="font-semibold tabular-nums text-ink">
                          {item.percent}%
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
            <section className="rounded-2xl bg-surface p-4 sm:p-5">
              <h2 className="mb-4 text-sm font-semibold text-ink">{products.topTitle}</h2>
              {productTop.length === 0 ? (
                <PanelEmptyState
                  icon={Package}
                  title={copy.empty.productTop.title}
                  description={copy.empty.productTop.description}
                />
              ) : (
                <ul className="space-y-5">
                  {productTop.map((item) => (
                    <li key={item.name}>
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                        <span className="truncate text-muted">{item.name}</span>
                        <span className="shrink-0 font-medium tabular-nums text-ink">
                          {item.sold}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-inset">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.round((item.sold / topSoldMax) * 100)}%`,
                            backgroundColor: item.tone,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl bg-surface p-4 sm:p-5">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  {PRODUCT_TABLE_ORDER.map((key) => {
                    const active = productTable === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setProductTable(key)}
                        className={cn(
                          "inline-flex h-8 items-center rounded-full px-3 text-xs font-medium transition-colors",
                          active
                            ? "bg-accent text-on-accent"
                            : "bg-inset text-muted hover:text-ink",
                        )}
                      >
                        {products.tableTabs[key]}
                      </button>
                    );
                  })}
                </div>
                <LocalizedLink
                  href={productsHref}
                  prefetch
                  onPointerEnter={() => warmDashboardRoute(productsHref)}
                  onFocus={() => warmDashboardRoute(productsHref)}
                  className="inline-flex min-h-10 items-center self-start rounded-full bg-inset px-3 text-xs font-medium text-muted transition-colors hover:text-ink sm:self-auto"
                >
                  {products.tableViewAll}
                </LocalizedLink>
              </div>
              {productTableRows.length === 0 ? (
                <PanelEmptyState
                  icon={Package}
                  title={copy.empty.productTable.title}
                  description={copy.empty.productTable.description}
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[28rem] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs font-medium text-muted">
                        <th className="pb-3 pr-3 font-medium">{products.tableColumns.product}</th>
                        <th className="pb-3 pr-3 font-medium">{products.tableColumns.sold}</th>
                        <th className="pb-3 pr-3 font-medium">{products.tableColumns.revenue}</th>
                        <th className="pb-3 font-medium">{products.tableColumns.stock}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {productTableRows.map((row) => (
                        <tr key={row.name}>
                          <td className="py-3.5 pr-3">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold text-white"
                                style={{ backgroundColor: row.tone }}
                                aria-hidden
                              >
                                {row.name.slice(0, 1)}
                              </span>
                              <span className="truncate text-sm font-medium text-ink">
                                {row.name}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 pr-3 text-sm tabular-nums text-ink">{row.sold}</td>
                          <td className="py-3.5 pr-3 text-sm font-semibold tabular-nums text-ink">
                            {formatUzs(row.revenue)}
                            {copy.currencySuffix}
                          </td>
                          <td className="py-3.5 text-sm tabular-nums text-ink">{row.stock}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      ) : null}

      {tab === "customers" && apiCustomers != null ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {customerKpis.map((kpi) => (
              <div key={kpi.key} className="rounded-2xl bg-surface p-4">
                <p className="text-xs font-medium text-muted">{kpi.label}</p>
                <p
                  className={cn(
                    "mt-1 font-semibold tabular-nums tracking-tight text-ink",
                    kpi.amount || kpi.percent ? "text-base sm:text-lg" : "text-xl sm:text-2xl",
                  )}
                >
                  {kpi.amount
                    ? `${formatUzs(kpi.value)}${copy.currencySuffix}`
                    : kpi.percent
                      ? formatPercentLabel(kpi.value)
                      : formatUzs(kpi.value)}
                </p>
                <MetricDelta value={kpi.delta} />
              </div>
            ))}
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_17.5rem]">
            <section className="rounded-2xl bg-surface p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-ink sm:text-base">
                    {customers.dynamicsTitle}
                  </h2>
                  <p className="mt-1 text-sm text-ink">
                    <span className="font-semibold tabular-nums">
                      {formatUzs(
                        apiCustomers.dynamics?.value ??
                          String(
                            customersChart?.values.reduce((sum, v) => sum + v, 0) ?? 0,
                          ),
                      )}
                    </span>{" "}
                    <MetricDelta
                      inline
                      value={apiCustomers.dynamics?.delta ?? "0%"}
                    />
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CUSTOMER_SERIES_ORDER.map((key) => {
                    const active = customerSeries === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setCustomerSeries(key)}
                        className={cn(
                          "inline-flex h-8 items-center rounded-full px-3 text-xs font-medium transition-colors",
                          active
                            ? "bg-accent text-on-accent"
                            : "bg-inset text-muted hover:text-ink",
                        )}
                      >
                        {customers.series[key]}
                      </button>
                    );
                  })}
                </div>
              </div>
              {customersChart && chartIsEmpty(customersChart.labels, customersChart.values) ? (
                <PanelEmptyState
                  icon={BarChart3}
                  title={copy.empty.chart.title}
                  description={copy.empty.chart.description}
                  className="h-[168px] sm:h-[200px]"
                />
              ) : customersChart ? (
                <TrendChart
                  className="h-[168px] w-full sm:h-[200px]"
                  labels={customersChart.labels}
                  values={customersChart.values}
                  ariaLabel={customers.dynamicsTitle}
                />
              ) : null}
            </section>

            <section className="rounded-2xl bg-surface p-4 sm:p-5">
              <h2 className="text-sm font-semibold text-ink">{customers.typesTitle}</h2>
              {customerTypes.length === 0 ? (
                <PanelEmptyState
                  icon={Users}
                  title={copy.empty.customerTypes.title}
                  description={copy.empty.customerTypes.description}
                  className="mt-4"
                />
              ) : (
                <>
                  <div className="mt-5 flex justify-center">
                    <div
                      className="relative h-36 w-36 rounded-full"
                      style={{ background: `conic-gradient(${customerTypesGradient})` }}
                      aria-hidden
                    >
                      <div className="absolute inset-5 rounded-full bg-surface" />
                      <div className="absolute inset-0 flex items-center justify-center px-3 text-center">
                        <p className="text-sm font-semibold tabular-nums text-ink">
                          {customerTypes[0]?.percent}%
                        </p>
                      </div>
                    </div>
                  </div>
                  <ul className="mt-5 space-y-2">
                    {customerTypes.map((item) => (
                      <li
                        key={item.key}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="inline-flex items-center gap-2 text-muted">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: item.tone }}
                            aria-hidden
                          />
                          {item.label}
                        </span>
                        <span className="font-semibold tabular-nums text-ink">
                          {item.percent}%
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          </div>

          <section className="rounded-2xl bg-surface p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-ink sm:text-base">{customers.topTitle}</h2>
              <LocalizedLink
                href={customersHref}
                prefetch
                onPointerEnter={() => warmDashboardRoute(customersHref)}
                onFocus={() => warmDashboardRoute(customersHref)}
                className="inline-flex min-h-10 items-center rounded-full bg-inset px-3 text-xs font-medium text-muted transition-colors hover:text-ink"
              >
                {customers.topViewAll}
              </LocalizedLink>
            </div>
            {topCustomers.length === 0 ? (
              <PanelEmptyState
                icon={Users}
                title={copy.empty.topCustomers.title}
                description={copy.empty.topCustomers.description}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs font-medium text-muted">
                      <th className="pb-3 pr-3 font-medium">{customers.topColumns.rank}</th>
                      <th className="pb-3 pr-3 font-medium">{customers.topColumns.customer}</th>
                      <th className="pb-3 pr-3 font-medium">{customers.topColumns.orders}</th>
                      <th className="pb-3 pr-3 font-medium">{customers.topColumns.spent}</th>
                      <th className="pb-3 font-medium">{customers.topColumns.avg}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {topCustomers.slice(0, 5).map((row, index) => (
                      <tr key={row.name}>
                        <td className="py-3.5 pr-3 text-xs font-semibold tabular-nums text-muted">
                          {index + 1}
                        </td>
                        <td className="py-3.5 pr-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold text-white"
                              style={{ backgroundColor: row.tone }}
                              aria-hidden
                            >
                              {row.initials}
                            </span>
                            <span className="truncate text-sm font-medium text-ink">{row.name}</span>
                          </div>
                        </td>
                        <td className="py-3.5 pr-3 text-sm tabular-nums text-ink">{row.orders}</td>
                        <td className="py-3.5 pr-3 text-sm font-semibold tabular-nums text-ink">
                          {formatUzs(row.spent)}
                          {copy.currencySuffix}
                        </td>
                        <td className="py-3.5 text-sm tabular-nums text-ink">
                          {formatUzs(row.avg)}
                          {copy.currencySuffix}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}

      {tab === "sales" && apiSales != null ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {salesKpis.map((kpi) => (
              <div key={kpi.key} className="rounded-2xl bg-surface p-4">
                <p className="text-xs font-medium text-muted">{kpi.label}</p>
                <p
                  className={cn(
                    "mt-1 font-semibold tabular-nums tracking-tight text-ink",
                    kpi.amount || kpi.percent ? "text-base sm:text-lg" : "text-xl sm:text-2xl",
                  )}
                >
                  {kpi.amount
                    ? `${formatUzs(kpi.value)}${copy.currencySuffix}`
                    : kpi.percent
                      ? formatPercentLabel(kpi.value)
                      : kpi.value}
                </p>
                <MetricDelta value={kpi.delta} />
              </div>
            ))}
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_17.5rem]">
            <section className="rounded-2xl bg-surface p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-ink sm:text-base">
                    {sales.dynamicsTitle}
                  </h2>
                  <p className="mt-1 text-sm text-ink">
                    <span className="font-semibold tabular-nums">
                      {formatUzs(apiSales.dynamics.value)}
                      {copy.currencySuffix}
                    </span>{" "}
                    <MetricDelta inline value={apiSales.dynamics.delta} />
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {GRANULARITY_ORDER.map((key) => {
                    const active = granularity === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setGranularity(key)}
                        className={cn(
                          "inline-flex h-8 items-center rounded-full px-3 text-xs font-medium transition-colors",
                          active
                            ? "bg-accent text-on-accent"
                            : "bg-inset text-muted hover:text-ink",
                        )}
                      >
                        {sales.granularity[key]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {salesChart && chartIsEmpty(salesChart.labels, salesChart.values) ? (
                <PanelEmptyState
                  icon={BarChart3}
                  title={copy.empty.chart.title}
                  description={copy.empty.chart.description}
                  className="h-[168px] sm:h-[200px]"
                />
              ) : salesChart ? (
                <TrendChart
                  className="h-[168px] w-full sm:h-[200px]"
                  labels={salesChart.labels}
                  values={salesChart.values}
                  ariaLabel={sales.dynamicsTitle}
                />
              ) : null}
            </section>

            <section className="rounded-2xl bg-surface p-4 sm:p-5">
              <h2 className="text-sm font-semibold text-ink">{sales.statusesTitle}</h2>
              <div className="mt-5 flex justify-center">
                <div
                  className="relative h-36 w-36 rounded-full"
                  style={{ background: `conic-gradient(${salesDonutGradient})` }}
                  aria-hidden
                >
                  <div className="absolute inset-5 rounded-full bg-surface" />
                  <div className="absolute inset-0 flex items-center justify-center px-3 text-center">
                    <p className="text-sm font-semibold tabular-nums text-ink">
                      {salesStatusesTotal}
                    </p>
                  </div>
                </div>
              </div>
              <ul className="mt-5 space-y-2">
                {salesStatuses.map((item) => (
                  <li
                    key={item.key}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="inline-flex items-center gap-2 text-muted">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: item.tone }}
                        aria-hidden
                      />
                      {item.label}
                    </span>
                    <span className="font-semibold tabular-nums text-ink">
                      {item.percent}%
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="rounded-2xl bg-surface p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-ink sm:text-base">{sales.recentTitle}</h2>
              <LocalizedLink
                href={ordersHref}
                prefetch
                onPointerEnter={() => warmDashboardRoute(ordersHref)}
                onFocus={() => warmDashboardRoute(ordersHref)}
                className="inline-flex min-h-10 items-center rounded-full bg-inset px-3 text-xs font-medium text-muted transition-colors hover:text-ink"
              >
                {sales.recentViewAll}
              </LocalizedLink>
            </div>
            {recentOrders.length === 0 ? (
              <PanelEmptyState
                icon={ShoppingBag}
                title={copy.empty.recentOrders.title}
                description={copy.empty.recentOrders.description}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[28rem] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs font-medium text-muted">
                      <th className="pb-3 pr-3 font-medium">{sales.recentColumns.id}</th>
                      <th className="pb-3 pr-3 font-medium">{sales.recentColumns.customer}</th>
                      <th className="pb-3 pr-3 font-medium">{sales.recentColumns.amount}</th>
                      <th className="pb-3 pr-3 font-medium">{sales.recentColumns.status}</th>
                      <th className="pb-3 font-medium">{sales.recentColumns.date}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {recentOrders.slice(0, 5).map((row) => (
                      <tr key={row.id}>
                        <td className="py-3.5 pr-3 text-xs font-semibold tabular-nums text-ink">
                          {row.id}
                        </td>
                        <td className="py-3.5 pr-3 text-sm text-ink">{row.customer}</td>
                        <td className="py-3.5 pr-3 text-sm font-semibold tabular-nums text-ink">
                          {formatUzs(row.amount)}
                          {copy.currencySuffix}
                        </td>
                        <td className="py-3.5 pr-3">
                          <span
                            className={cn(
                              "inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-semibold",
                              statusBadgeTone[row.status],
                            )}
                          >
                            {sales.recentStatuses[row.status]}
                          </span>
                        </td>
                        <td className="py-3.5 text-sm text-muted">{row.date}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
