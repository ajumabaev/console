"use client";

import {
  BarChart3,
  Calendar,
  Check,
  Clock3,
  Package,
  ShoppingBag,
  Users,
  X,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  DashboardFilterTabs,
  DashboardTabsBar,
} from "@/components/dashboard/dashboard-toolbar";
import { FilterMenu } from "@/components/dashboard/filter-menu";
import { MetricDelta } from "@/components/dashboard/metric-delta";
import {
  formatMobileCardTitle,
  MobileTableCard,
  MobileTableCardList,
  MobileTableDetailRow,
} from "@/components/dashboard/mobile-table-cards";
import { PanelEmptyState } from "@/components/dashboard/panel-empty-state";
import { ProductCoverThumb } from "@/components/dashboard/product-cover-thumb";
import { ProductStockDisplay } from "@/components/dashboard/product-stock-display";
import { QueryError } from "@/components/dashboard/query-error";
import { StoreScopeFilter } from "@/components/dashboard/store-scope-filter";
import { TrendChart } from "@/components/dashboard/trend-chart";
import { useUserTimezone } from "@/components/dashboard/user-timezone-provider";
import {
  LocalizedLink,
  useLocalizedRouter,
} from "@/components/ui/localized-link";
import {
  DashboardPageSkeleton,
  TableRowsSkeleton,
} from "@/components/ui/skeleton";
import {
  ANALYTICS_CUSTOMER_TYPE_ORDER,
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
import { getProductsPageCopy } from "@/content/dashboard/products";
import {
  fetchAnalyticsCustomers,
  fetchAnalyticsOverview,
  fetchAnalyticsProducts,
  fetchAnalyticsSales,
  fetchPlatformAnalyticsCustomers,
  fetchPlatformAnalyticsOverview,
  fetchPlatformAnalyticsProducts,
  fetchPlatformAnalyticsSales,
} from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import { useIsPlatformAdmin } from "@/lib/dashboard-identity";
import { usePlatformStoreScope } from "@/lib/use-platform-store-scope";
import {
  deltaToneClass,
  formatOrderRef,
  formatPercentLabel,
  formatSignedPercentLabel,
  formatUzs,
} from "@/lib/format";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { normalizeOrderStatus } from "@/lib/order-status";
import { fetchQueryCache, peekQueryCache, QUERY_KEYS } from "@/lib/query-cache";
import {
  PERIOD_ORDER,
  periodMaxDays,
  type PeriodKey,
} from "@/lib/table-filters";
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
  new: "#3b82f6",
  confirmed: "#6366f1",
  assembling: "#eab308",
  delivering: "#f97316",
  completed: "#22c55e",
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

type DonutLegendItem = {
  key: string;
  label: string;
  percent: number;
  tone: string;
};

const PANEL_VIEW_ALL_CLASS =
  "inline-flex min-h-10 shrink-0 items-center rounded-full bg-inset px-3 text-xs font-medium text-muted transition-colors hover:text-ink";

function PanelViewAllLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  const warm = () => warmDashboardRoute(href);
  return (
    <LocalizedLink
      href={href}
      prefetch
      onPointerEnter={warm}
      onFocus={warm}
      className={PANEL_VIEW_ALL_CLASS}
    >
      {label}
    </LocalizedLink>
  );
}

/** Side card: always-circular donut; leaves air if the box is not square. */
function DonutStatPanel({
  title,
  centerLabel,
  centerSubLabel,
  gradient,
  items,
  empty,
}: {
  title: string;
  centerLabel: string;
  centerSubLabel?: string;
  gradient: string;
  items: DonutLegendItem[];
  empty?: ReactNode;
}) {
  return (
    <section className="flex h-full min-h-0 flex-col rounded-2xl bg-surface p-4 sm:p-5">
      <h2 className="shrink-0 text-sm font-semibold text-ink">{title}</h2>
      {empty ? (
        <div className="mt-4 flex min-h-0 flex-1 flex-col">{empty}</div>
      ) : (
        <>
          <div className="flex min-h-[7.5rem] flex-1 items-center justify-center overflow-hidden py-3">
            <div
              className="relative aspect-square w-full max-w-[9rem] shrink-0 rounded-full"
              style={{
                background: `conic-gradient(${gradient})`,
              }}
              aria-hidden
            >
              <div className="absolute inset-[18%] rounded-full bg-surface" />
              <div className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
                <p className="text-sm font-semibold tabular-nums text-ink">
                  {centerLabel}
                </p>
                {centerSubLabel ? (
                  <p className="mt-0.5 text-[10px] font-medium text-muted">
                    {centerSubLabel}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
          <ul className="mt-auto shrink-0 space-y-2 pt-2">
            {items.map((item) => (
              <li
                key={item.key}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <span className="inline-flex items-center gap-2 text-muted">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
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
  );
}

function TableRowLink({
  href,
  className,
  children,
  focusable = false,
}: {
  href: string | null;
  className?: string;
  children: ReactNode;
  focusable?: boolean;
}) {
  if (href == null) {
    return <div className={className}>{children}</div>;
  }
  const warm = () => warmDashboardRoute(href);
  return (
    <LocalizedLink
      href={href}
      prefetch
      tabIndex={focusable ? undefined : -1}
      onPointerEnter={warm}
      onFocus={focusable ? warm : undefined}
      className={className}
    >
      {children}
    </LocalizedLink>
  );
}

const statusBadgeTone: Record<OrderStatus, string> = {
  new: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  confirmed: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  assembling: "bg-[color-mix(in_srgb,#eab308_18%,transparent)] text-[#ca8a04] dark:text-[#eab308]",
  delivering: "bg-[color-mix(in_srgb,#f97316_18%,transparent)] text-[#ea580c] dark:text-[#fb923c]",
  completed: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  cancelled: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
};

const StatusBadgeIcon = {
  new: Clock3,
  confirmed: Clock3,
  assembling: Clock3,
  delivering: Clock3,
  completed: Check,
  cancelled: X,
} as const;

function productTableApiKey(key: AnalyticsProductTableKey): string {
  return key === "lowStock" ? "low_stock" : key;
}

function warmAnalyticsProductTable(
  period: string,
  key: AnalyticsProductTableKey,
  reportingTz: string,
  isPlatformAdmin: boolean,
  platformStoreId: number | null,
): void {
  const table = productTableApiKey(key);
  const scope = platformStoreId ?? "all";
  const cacheKey = isPlatformAdmin
    ? `platform:analytics:products:${period}:${table}:${scope}:${reportingTz}`
    : QUERY_KEYS.analyticsProducts(period, table, reportingTz);
  if (peekQueryCache(cacheKey) !== undefined) return;
  void fetchQueryCache(cacheKey, () =>
    isPlatformAdmin
      ? fetchPlatformAnalyticsProducts(period, table, platformStoreId)
      : fetchAnalyticsProducts(period, table),
  ).catch(() => undefined);
}

const DEFAULT_CATEGORY_TONES = ["#22c55e", "#3b82f6", "#eab308", "#a855f7", "#71717a"];

function toneFromName(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  const palette = ["#71717a", "#22c55e", "#3b82f6", "#eab308", "#ef4444", "#a855f7"];
  return palette[hash % palette.length] ?? "#71717a";
}

function localYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function zeroDayLabels(days: number): string[] {
  const n = Math.max(1, days);
  const end = new Date();
  end.setHours(12, 0, 0, 0);
  const labels: string[] = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(end);
    d.setDate(end.getDate() - i);
    labels.push(localYmd(d));
  }
  return labels;
}

function chartOrZeros(
  chart: { labels: string[]; values: number[] } | null | undefined,
  days: number,
): { labels: string[]; values: number[] } {
  if (chart && chart.labels.length > 0) {
    return {
      labels: chart.labels,
      values: chart.labels.map((_, i) => Number(chart.values[i]) || 0),
    };
  }
  const labels = zeroDayLabels(days);
  return { labels, values: labels.map(() => 0) };
}

function formatShortDate(iso: string, locale: Locale, timeZone: string): string {
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  const date = ymd
    ? new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]), 12, 0, 0, 0)
    : new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const localeTag = locale === "uz" ? "uz-UZ" : locale === "ru" ? "ru-RU" : "en-GB";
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
    (key === "new" ||
      key === "confirmed" ||
      key === "assembling" ||
      key === "delivering" ||
      key === "completed" ||
      key === "cancelled")
  ) {
    return salesStatuses[key as AnalyticsSalesStatusKey] ?? key;
  }
  return kpis.find((item) => item.key === key)?.label ?? key;
}

const DEFAULT_PRODUCT_TONE = "#71717a";

export function AnalyticsView({ copy, locale, initialTab }: AnalyticsViewProps) {
  const router = useLocalizedRouter();
  const reportingTz = useUserTimezone();
  const isPlatformAdmin = useIsPlatformAdmin();
  const { storeId: platformStoreId } = usePlatformStoreScope();
  const platformScopeKey = platformStoreId ?? "all";
  const filters = useMemo(() => getFilterCopy(locale), [locale]);
  const productsListCopy = useMemo(() => getProductsPageCopy(locale), [locale]);
  const [tab, setTab] = useDashboardTab(TAB_ORDER, "overview", initialTab);
  const [period, setPeriod] = useState<PeriodKey>("7d");
  const [periodOpen, setPeriodOpen] = useState(false);
  const [storeMenuOpen, setStoreMenuOpen] = useState(false);
  const [granularity, setGranularity] = useState<AnalyticsGranularity>("day");
  const [productTable, setProductTable] = useState<AnalyticsProductTableKey>("profitable");
  const [customerSeries, setCustomerSeries] =
    useState<AnalyticsCustomerSeriesKey>("new");
  const ordersHref = "/dashboard/orders";
  const productsHref = "/dashboard/products";
  const customersHref = "/dashboard/customers";
  const apiPeriod = period === "all" ? "90d" : period;

  const overviewQuery = useCachedQuery(
    tab === "overview"
      ? isPlatformAdmin
        ? `platform:analytics:overview:${apiPeriod}:${platformScopeKey}:${reportingTz}`
        : QUERY_KEYS.analyticsOverview(apiPeriod, reportingTz)
      : null,
    () =>
      isPlatformAdmin
        ? fetchPlatformAnalyticsOverview(apiPeriod, platformStoreId)
        : fetchAnalyticsOverview(apiPeriod),
    { staleMs: 45_000, enabled: tab === "overview", platformScope: isPlatformAdmin },
  );
  const salesQuery = useCachedQuery(
    tab === "sales"
      ? isPlatformAdmin
        ? `platform:analytics:sales:${apiPeriod}:${granularity}:${platformScopeKey}:${reportingTz}`
        : QUERY_KEYS.analyticsSales(apiPeriod, granularity, reportingTz)
      : null,
    () =>
      isPlatformAdmin
        ? fetchPlatformAnalyticsSales(apiPeriod, granularity, platformStoreId)
        : fetchAnalyticsSales(apiPeriod, granularity),
    { staleMs: 45_000, enabled: tab === "sales", platformScope: isPlatformAdmin },
  );
  const productTableApi = productTableApiKey(productTable);
  const productsQuery = useCachedQuery(
    tab === "products"
      ? isPlatformAdmin
        ? `platform:analytics:products:${apiPeriod}:${productTableApi}:${platformScopeKey}:${reportingTz}`
        : QUERY_KEYS.analyticsProducts(apiPeriod, productTableApi, reportingTz)
      : null,
    () =>
      isPlatformAdmin
        ? fetchPlatformAnalyticsProducts(apiPeriod, productTableApi, platformStoreId)
        : fetchAnalyticsProducts(apiPeriod, productTableApi),
    { staleMs: 45_000, enabled: tab === "products", platformScope: isPlatformAdmin },
  );
  const customersQuery = useCachedQuery(
    tab === "customers"
      ? isPlatformAdmin
        ? `platform:analytics:customers:${apiPeriod}:${customerSeries}:${platformScopeKey}:${reportingTz}`
        : QUERY_KEYS.analyticsCustomers(apiPeriod, customerSeries, reportingTz)
      : null,
    () =>
      isPlatformAdmin
        ? fetchPlatformAnalyticsCustomers(apiPeriod, customerSeries, platformStoreId)
        : fetchAnalyticsCustomers(apiPeriod, customerSeries),
    { staleMs: 45_000, enabled: tab === "customers", platformScope: isPlatformAdmin },
  );

  useEffect(() => {
    if (tab !== "products") return;
    for (const key of PRODUCT_TABLE_ORDER) {
      warmAnalyticsProductTable(
        apiPeriod,
        key,
        reportingTz,
        isPlatformAdmin,
        platformStoreId,
      );
    }
  }, [tab, apiPeriod, reportingTz, isPlatformAdmin, platformStoreId]);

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

  const chartDays = periodMaxDays(apiPeriod) ?? 7;
  const overviewSeries = useMemo(
    () => chartOrZeros(overviewChart, chartDays),
    [overviewChart, chartDays],
  );
  const salesSeries = useMemo(
    () => chartOrZeros(salesChart, chartDays),
    [salesChart, chartDays],
  );
  const productsSeries = useMemo(
    () => chartOrZeros(productsChart, chartDays),
    [productsChart, chartDays],
  );
  const customersSeries = useMemo(
    () => chartOrZeros(customersChart, chartDays),
    [customersChart, chartDays],
  );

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
      const key = normalizeOrderStatus(item.key);
      const copyStatus = sales.statuses.find((s) => s.key === key);
      return {
        key,
        label:
          copyStatus?.label ??
          sales.recentStatuses[key] ??
          key,
        percent: item.percent,
        tone: SALES_STATUS_TONE[key] ?? copyStatus?.tone ?? "#71717a",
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
      orderId: row.id,
      id: row.number,
      customer: row.customer_name,
      amount: row.total,
      status: normalizeOrderStatus(row.status),
      date: formatShortDate(row.created_at, locale, reportingTz),
    }));
  }, [apiSales, locale]);

  const overviewCategories = apiOverview?.categories ?? [];
  const overviewTopProducts = useMemo(() => {
    if (apiOverview == null) return [];
    return apiOverview.top_products.map((row, index) => ({
      id: row.id ?? null,
      name: row.name,
      qty: row.qty,
      revenue: row.revenue,
      coverUrl: row.cover_url?.trim() || null,
      tone: row.tone || toneFromName(row.name),
      key: `top-product-${index}-${row.id ?? "x"}-${row.name}`,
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
    const total = apiProducts.categories_total ?? 0;
    return replaceDigitsInLabel(products.categoriesTotal, total);
  }, [apiProducts, products.categoriesTotal]);

  const productTop = useMemo(() => {
    if (apiProducts == null) return [];
    return apiProducts.top.map((item) => ({
      id: item.id ?? null,
      name: item.name,
      sold: item.sold,
      coverUrl: item.cover_url?.trim() || null,
      tone: item.tone || toneFromName(item.name),
    }));
  }, [apiProducts]);

  const topSoldMax = Math.max(...productTop.map((item) => item.sold), 1);

  const productTableRows = useMemo(() => {
    if (apiProducts == null) return [];
    return apiProducts.table_rows.map((row, index) => ({
      id: row.id ?? null,
      name: row.name,
      sold: row.sold ?? 0,
      revenue: row.revenue ?? "0",
      stock: row.stock ?? 0,
      coverUrl: row.cover_url?.trim() || null,
      tone: row.tone || toneFromName(row.name),
      key: `product-${index}-${row.id ?? "x"}-${row.name}`,
    }));
  }, [apiProducts]);

  const productTableBusy =
    productsQuery.loading || productsQuery.refreshing;
  const productTableRowsByTabRef = useRef<
    Partial<Record<string, typeof productTableRows>>
  >({});
  if (productTableRows.length > 0) {
    productTableRowsByTabRef.current[productTableApi] = productTableRows;
  }
  const displayProductTableRows =
    productTableRows.length > 0
      ? productTableRows
      : productTableBusy
        ? (productTableRowsByTabRef.current[productTableApi] ?? [])
        : [];
  const showProductTableSkeleton =
    productTableBusy && displayProductTableRows.length === 0;
  const showProductTableEmpty =
    !productTableBusy && displayProductTableRows.length === 0;

  const customerTypesTotal = useMemo(() => {
    if (apiCustomers == null) return "0";
    const row = apiCustomers.kpis?.find((k) => k.key === "total");
    return row?.value ?? "0";
  }, [apiCustomers]);

  const customerTypes = useMemo(() => {
    if (apiCustomers == null) return [];
    const types = apiCustomers.types ?? [];
    const byKey = new Map(types.map((item) => [item.key, item]));
    const fallbackTone: Record<string, string> = {
      new: "#3b82f6",
      active: "#22c55e",
      frozen: "#f59e0b",
      blocked: "#ef4444",
    };
    return ANALYTICS_CUSTOMER_TYPE_ORDER.map((key) => {
      const item = byKey.get(key);
      return {
        key,
        label: customers.typeLabels[key],
        percent: item?.percent ?? 0,
        tone: item?.tone || fallbackTone[key] || "#71717a",
      };
    });
  }, [apiCustomers, customers.typeLabels]);

  const customerTypesGradient = useMemo(
    () => buildDonutGradient(customerTypes),
    [customerTypes],
  );

  const topCustomers = useMemo(() => {
    if (apiCustomers == null) return [];
    return (apiCustomers.top_customers ?? []).map((row, index) => ({
      id: row.id ?? null,
      name: row.name,
      orders: row.orders,
      spent: row.spent,
      avg: row.avg,
      key: `customer-${index}-${row.id ?? "x"}-${row.name}`,
    }));
  }, [apiCustomers]);

  const overviewGrowth =
    apiOverview != null
      ? formatSignedPercentLabel(apiOverview.growth_pct)
      : "0%";
  const overviewRepeat =
    apiOverview != null
      ? formatPercentLabel(apiOverview.repeat_pct)
      : "0%";
  const overviewConversion =
    apiOverview != null
      ? formatPercentLabel(apiOverview.conversion_pct)
      : "0%";

  if (loading && !data) {
    return <DashboardPageSkeleton label="Loading analytics" />;
  }
  if (error && !data) {
    return <QueryError error={error} onRetry={() => void reload()} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <DashboardTabsBar
        tabs={TAB_ORDER.map((key) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(key)}
              className={cn(
                "inline-flex shrink-0 min-h-10 items-center rounded-full px-3.5 text-sm font-medium transition-colors",
                active
                  ? "bg-accent text-on-accent"
                  : "bg-surface text-muted hover:text-ink",
              )}
            >
              {copy.tabs[key]}
            </button>
          );
        })}
        actions={
          <div className="flex items-center gap-2">
            {isPlatformAdmin ? (
              <StoreScopeFilter
                locale={locale}
                open={storeMenuOpen}
                onOpenChange={setStoreMenuOpen}
              />
            ) : null}
            <FilterMenu
              label={filters.periods[period]}
              sheetTitle={filters.sheetPeriod}
              value={period}
              options={periodOptions}
              open={periodOpen}
              onOpenChange={setPeriodOpen}
              onChange={(value) => setPeriod(value as PeriodKey)}
              icon={
                <Calendar className="h-4 w-4" strokeWidth={1.75} aria-hidden />
              }
            />
          </div>
        }
      />

      {tab === "overview" && apiOverview != null ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {overviewKpis.map((kpi) => (
              <div key={kpi.key} className="rounded-2xl bg-surface p-4">
                <p className="text-xs font-medium text-muted">{kpi.label}</p>
                <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-ink sm:text-2xl">
                  {kpi.amount
                    ? `${formatUzs(kpi.value)}${copy.currencySuffix}`
                    : formatUzs(kpi.value)}
                </p>
                <MetricDelta value={kpi.delta} />
              </div>
            ))}
          </div>

          <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_11rem]">
            <section className="rounded-2xl bg-surface p-4 sm:p-5">
              <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">
                {overview.dynamicsTitle}
              </h2>
              <TrendChart
                className="h-[300px] w-full"
                labels={overviewSeries.labels}
                values={overviewSeries.values}
                ariaLabel={overview.dynamicsTitle}
                valueFormat="money"
                locale={locale}
              />
            </section>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:flex lg:h-full lg:min-h-0 lg:flex-col">
              <div className="flex min-w-0 flex-col justify-between rounded-2xl bg-surface px-3 py-3.5 sm:px-4 lg:flex-1">
                <p className="text-xs font-medium text-muted">{overview.growthLabel}</p>
                <p
                  className={cn(
                    "py-1.5 text-xl font-semibold tabular-nums tracking-tight sm:text-2xl",
                    deltaToneClass(overviewGrowth),
                  )}
                >
                  {overviewGrowth}
                </p>
                <p className="text-[11px] text-muted sm:text-xs">{overview.growthHint}</p>
              </div>
              <div className="flex min-w-0 flex-col justify-between rounded-2xl bg-surface px-3 py-3.5 sm:px-4 lg:flex-1">
                <p className="text-xs font-medium text-muted">{overview.repeatLabel}</p>
                <p className="py-1.5 text-xl font-semibold tabular-nums tracking-tight text-ink sm:text-2xl">
                  {overviewRepeat}
                </p>
                <p className="text-[11px] text-muted sm:text-xs">{overview.repeatHint}</p>
              </div>
              <div className="flex min-w-0 flex-col justify-between rounded-2xl bg-surface px-3 py-3.5 sm:px-4 lg:flex-1">
                <p className="text-xs font-medium text-muted">{overview.conversionLabel}</p>
                <p className="py-1.5 text-xl font-semibold tabular-nums tracking-tight text-ink sm:text-2xl">
                  {overviewConversion}
                </p>
                <p className="text-[11px] text-muted sm:text-xs">
                  {overview.conversionHint}
                </p>
              </div>
            </div>
          </div>

          <div className="grid items-stretch gap-4 sm:grid-cols-[minmax(14rem,16rem)_minmax(0,1fr)]">
            <section className="flex h-full flex-col rounded-2xl bg-surface p-4 max-sm:order-first sm:p-5">
              <h2 className="mb-4 shrink-0 text-sm font-semibold text-ink sm:text-base">
                {overview.categoriesTitle}
              </h2>
              {overviewCategories.length === 0 ? (
                <PanelEmptyState
                  icon={Package}
                  title={copy.empty.categories.title}
                  description={copy.empty.categories.description}
                  className="flex-1"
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

            <section className="flex h-full min-w-0 flex-col rounded-2xl bg-surface p-4 max-sm:order-last sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-ink sm:text-base">
                  {overview.topProductsTitle}
                </h2>
                <PanelViewAllLink
                  href={productsHref}
                  label={overview.topViewAll}
                />
              </div>
              {overviewTopProducts.length === 0 ? (
                <PanelEmptyState
                  icon={Package}
                  title={copy.empty.topProducts.title}
                  description={copy.empty.topProducts.description}
                />
              ) : (
                <>
                  <MobileTableCardList tone="inset" beside>
                    {overviewTopProducts.map((row) => {
                      const href =
                        row.id != null ? `/dashboard/products/${row.id}` : null;
                      return (
                        <MobileTableCard
                          key={row.key}
                          title={
                            row.id != null
                              ? formatMobileCardTitle(
                                  copy.cardTitles.product,
                                  row.id,
                                )
                              : row.name
                          }
                          onClick={
                            href
                              ? () => router.push(href)
                              : undefined
                          }
                        >
                          <MobileTableDetailRow
                            label={overview.topColumns.product}
                            value={
                              <span className="flex min-w-0 items-center justify-end gap-2">
                                <ProductCoverThumb
                                  name={row.name}
                                  coverUrl={row.coverUrl}
                                  tone={row.tone}
                                  className="h-8 w-8 rounded-lg"
                                />
                                <span className="truncate">{row.name}</span>
                              </span>
                            }
                          />
                          <MobileTableDetailRow
                            label={overview.topColumns.qty}
                            value={
                              <span className="tabular-nums">{row.qty}</span>
                            }
                          />
                          <MobileTableDetailRow
                            label={overview.topColumns.revenue}
                            value={
                              <span className="font-semibold tabular-nums">
                                {formatUzs(row.revenue)}
                                {copy.currencySuffix}
                              </span>
                            }
                          />
                        </MobileTableCard>
                      );
                    })}
                  </MobileTableCardList>
                  <div className="hidden overflow-x-auto lg:block">
                    <table className="w-full min-w-[20rem] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-border text-xs font-medium text-muted">
                          <th className="pb-3 pr-3 font-medium">{overview.topColumns.product}</th>
                          <th className="pb-3 pr-3 font-medium">{overview.topColumns.qty}</th>
                          <th className="pb-3 font-medium">{overview.topColumns.revenue}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {overviewTopProducts.map((row) => {
                          const href =
                            row.id != null
                              ? `/dashboard/products/${row.id}`
                              : null;
                          return (
                            <tr key={row.key} className="group">
                              <td className="p-0">
                                <TableRowLink
                                  href={href}
                                  focusable
                                  className="flex items-center gap-2.5 py-3.5 pr-3"
                                >
                                  <ProductCoverThumb
                                    name={row.name}
                                    coverUrl={row.coverUrl}
                                    tone={row.tone}
                                    className="h-8 w-8 rounded-lg"
                                  />
                                  <span className="truncate text-sm font-medium text-ink transition-colors group-hover:text-accent">
                                    {row.name}
                                  </span>
                                </TableRowLink>
                              </td>
                              <td className="p-0">
                                <TableRowLink
                                  href={href}
                                  className="block py-3.5 pr-3 text-sm tabular-nums text-ink"
                                >
                                  {row.qty}
                                </TableRowLink>
                              </td>
                              <td className="p-0">
                                <TableRowLink
                                  href={href}
                                  className="block py-3.5 text-sm font-semibold tabular-nums text-ink"
                                >
                                  {formatUzs(row.revenue)}
                                  {copy.currencySuffix}
                                </TableRowLink>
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
          </div>
        </>
      ) : null}

      {tab === "products" && apiProducts != null ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {productKpis.map((kpi) => (
              <div key={kpi.key} className="rounded-2xl bg-surface p-4">
                <p className="text-xs font-medium text-muted">{kpi.label}</p>
                <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-ink sm:text-2xl">
                  {kpi.amount
                    ? `${formatUzs(kpi.value)}${copy.currencySuffix}`
                    : formatUzs(kpi.value)}
                </p>
                <MetricDelta value={kpi.delta} />
              </div>
            ))}
          </div>

          <div className="grid items-stretch gap-4 xl:grid-cols-[minmax(0,1fr)_16rem]">
            <section className="min-w-0 rounded-2xl bg-surface p-4 sm:p-5">
              <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">
                {products.dynamicsTitle}
              </h2>
              <TrendChart
                className="h-[300px] w-full"
                labels={productsSeries.labels}
                values={productsSeries.values}
                ariaLabel={products.dynamicsTitle}
                valueFormat="count"
                locale={locale}
              />
            </section>

            <div className="hidden h-full min-h-0 xl:block">
              <DonutStatPanel
                title={products.categoriesTitle}
                centerLabel={productCategoriesTotal}
                gradient={productCategoriesGradient}
                items={productCategories.map((item) => ({
                  key: item.label,
                  label: item.label,
                  percent: item.percent,
                  tone: item.tone,
                }))}
                empty={
                  productCategories.length === 0 ? (
                    <PanelEmptyState
                      icon={Package}
                      title={copy.empty.productCategories.title}
                      description={copy.empty.productCategories.description}
                    />
                  ) : null
                }
              />
            </div>
          </div>

          <div className="grid items-stretch gap-4 xl:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
            <div className="grid items-stretch gap-4 max-sm:order-first sm:grid-cols-[minmax(0,1fr)_minmax(14rem,16rem)] xl:grid-cols-1">
              <section className="flex h-full min-w-0 flex-col rounded-2xl bg-surface p-4 sm:p-5">
                <h2 className="mb-4 shrink-0 text-sm font-semibold text-ink">
                  {products.topTitle}
                </h2>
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

              <div className="min-h-0 h-full xl:hidden">
                <DonutStatPanel
                  title={products.categoriesTitle}
                  centerLabel={productCategoriesTotal}
                  gradient={productCategoriesGradient}
                  items={productCategories.map((item) => ({
                    key: item.label,
                    label: item.label,
                    percent: item.percent,
                    tone: item.tone,
                  }))}
                  empty={
                    productCategories.length === 0 ? (
                      <PanelEmptyState
                        icon={Package}
                        title={copy.empty.productCategories.title}
                        description={copy.empty.productCategories.description}
                      />
                    ) : null
                  }
                />
              </div>
            </div>

            <section className="rounded-2xl bg-surface p-4 max-sm:order-last sm:p-5">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <DashboardFilterTabs className="gap-1.5" bleed={false}>
                  {PRODUCT_TABLE_ORDER.map((key) => {
                    const active = productTable === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setProductTable(key)}
                        onPointerEnter={() =>
                          warmAnalyticsProductTable(
                            apiPeriod,
                            key,
                            reportingTz,
                            isPlatformAdmin,
                            platformStoreId,
                          )
                        }
                        onFocus={() =>
                          warmAnalyticsProductTable(
                            apiPeriod,
                            key,
                            reportingTz,
                            isPlatformAdmin,
                            platformStoreId,
                          )
                        }
                        className={cn(
                          "inline-flex h-8 shrink-0 items-center rounded-full px-3 text-xs font-medium transition-colors",
                          active
                            ? "bg-accent text-on-accent"
                            : "bg-inset text-muted hover:text-ink",
                        )}
                      >
                        {products.tableTabs[key]}
                      </button>
                    );
                  })}
                </DashboardFilterTabs>
                <PanelViewAllLink
                  href={productsHref}
                  label={products.tableViewAll}
                />
              </div>
              {showProductTableSkeleton ? (
                <TableRowsSkeleton
                  rows={5}
                  columns={4}
                  label="Loading product table"
                />
              ) : showProductTableEmpty ? (
                <PanelEmptyState
                  icon={Package}
                  title={copy.empty.productTable.title}
                  description={copy.empty.productTable.description}
                />
              ) : (
                <>
                  <MobileTableCardList tone="inset">
                    {displayProductTableRows.map((row) => {
                      const href =
                        row.id != null ? `/dashboard/products/${row.id}` : null;
                      return (
                        <MobileTableCard
                          key={row.key}
                          title={
                            row.id != null
                              ? formatMobileCardTitle(
                                  copy.cardTitles.product,
                                  row.id,
                                )
                              : row.name
                          }
                          onClick={
                            href ? () => router.push(href) : undefined
                          }
                        >
                          <MobileTableDetailRow
                            label={products.tableColumns.product}
                            value={
                              <span className="flex min-w-0 items-center justify-end gap-2">
                                <ProductCoverThumb
                                  name={row.name}
                                  coverUrl={row.coverUrl}
                                  tone={row.tone}
                                  className="h-8 w-8 rounded-lg"
                                />
                                <span className="truncate">{row.name}</span>
                              </span>
                            }
                          />
                          <MobileTableDetailRow
                            label={products.tableColumns.sold}
                            value={
                              <span className="tabular-nums">{row.sold}</span>
                            }
                          />
                          <MobileTableDetailRow
                            label={products.tableColumns.revenue}
                            value={
                              <span className="font-semibold tabular-nums">
                                {formatUzs(row.revenue)}
                                {copy.currencySuffix}
                              </span>
                            }
                          />
                          <MobileTableDetailRow
                            label={products.tableColumns.stock}
                            value={
                              <ProductStockDisplay
                                stock={row.stock}
                                unlimitedLabel={productsListCopy.stockUnlimited}
                              />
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
                          <th className="pb-3 pr-3 font-medium">{products.tableColumns.product}</th>
                          <th className="pb-3 pr-3 font-medium">{products.tableColumns.sold}</th>
                          <th className="pb-3 pr-3 font-medium">{products.tableColumns.revenue}</th>
                          <th className="pb-3 font-medium">{products.tableColumns.stock}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {displayProductTableRows.map((row) => {
                          const href =
                            row.id != null
                              ? `/dashboard/products/${row.id}`
                              : null;
                          return (
                            <tr key={row.key} className="group">
                              <td className="p-0">
                                <TableRowLink
                                  href={href}
                                  focusable
                                  className="flex items-center gap-2.5 py-3.5 pr-3"
                                >
                                  <ProductCoverThumb
                                    name={row.name}
                                    coverUrl={row.coverUrl}
                                    tone={row.tone}
                                    className="h-8 w-8 rounded-lg"
                                  />
                                  <span className="truncate text-sm font-medium text-ink transition-colors group-hover:text-accent">
                                    {row.name}
                                  </span>
                                </TableRowLink>
                              </td>
                              <td className="p-0">
                                <TableRowLink
                                  href={href}
                                  className="block py-3.5 pr-3 text-sm tabular-nums text-ink"
                                >
                                  {row.sold}
                                </TableRowLink>
                              </td>
                              <td className="p-0">
                                <TableRowLink
                                  href={href}
                                  className="block py-3.5 pr-3 text-sm font-semibold tabular-nums text-ink"
                                >
                                  {formatUzs(row.revenue)}
                                  {copy.currencySuffix}
                                </TableRowLink>
                              </td>
                              <td className="p-0">
                                <TableRowLink
                                  href={href}
                                  className="block py-3.5 text-sm text-ink"
                                >
                                  <ProductStockDisplay
                                    stock={row.stock}
                                    unlimitedLabel={productsListCopy.stockUnlimited}
                                  />
                                </TableRowLink>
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
          </div>
        </>
      ) : null}

      {tab === "customers" && apiCustomers != null ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {customerKpis.map((kpi) => (
              <div key={kpi.key} className="rounded-2xl bg-surface p-4">
                <p className="text-xs font-medium text-muted">{kpi.label}</p>
                <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-ink sm:text-2xl">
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

          <div className="grid items-stretch gap-4 xl:grid-cols-[minmax(0,1fr)_16rem]">
            <section className="min-w-0 rounded-2xl bg-surface p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-ink sm:text-base">
                  {customers.dynamicsTitle}
                </h2>
                <DashboardFilterTabs
                  aria-label={customers.dynamicsTitle}
                  className="gap-1.5"
                  bleed={false}
                >
                  {CUSTOMER_SERIES_ORDER.map((key) => {
                    const active = customerSeries === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setCustomerSeries(key)}
                        className={cn(
                          "inline-flex h-8 shrink-0 items-center rounded-full px-3 text-xs font-medium transition-colors",
                          active
                            ? "bg-accent text-on-accent"
                            : "bg-inset text-muted hover:text-ink",
                        )}
                      >
                        {customers.series[key]}
                      </button>
                    );
                  })}
                </DashboardFilterTabs>
              </div>
              <TrendChart
                className="h-[300px] w-full"
                labels={customersSeries.labels}
                values={customersSeries.values}
                ariaLabel={customers.dynamicsTitle}
                valueFormat="count"
                locale={locale}
              />
            </section>

            <div className="hidden h-full min-h-0 xl:block">
              <DonutStatPanel
                title={customers.typesTitle}
                centerLabel={customerTypesTotal}
                centerSubLabel={customers.typesCenter}
                gradient={customerTypesGradient}
                items={customerTypes.map((item) => ({
                  key: item.key,
                  label: item.label,
                  percent: item.percent,
                  tone: item.tone,
                }))}
                empty={
                  customerTypes.length === 0 ? (
                    <PanelEmptyState
                      icon={Users}
                      title={copy.empty.customerTypes.title}
                      description={copy.empty.customerTypes.description}
                    />
                  ) : null
                }
              />
            </div>
          </div>

          <div className="grid items-start gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(14rem,16rem)] xl:grid-cols-1">
            <section className="min-w-0 rounded-2xl bg-surface p-4 max-sm:order-last sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-ink sm:text-base">
                  {customers.topTitle}
                </h2>
                <PanelViewAllLink
                  href={customersHref}
                  label={customers.topViewAll}
                />
              </div>
              {topCustomers.length === 0 ? (
                <PanelEmptyState
                  icon={Users}
                  title={copy.empty.topCustomers.title}
                  description={copy.empty.topCustomers.description}
                />
              ) : (
                <>
                  <MobileTableCardList tone="inset" beside>
                    {topCustomers.slice(0, 5).map((row) => {
                      const href =
                        row.id != null
                          ? `/dashboard/customers/${row.id}`
                          : null;
                      return (
                        <MobileTableCard
                          key={row.key}
                          title={
                            row.id != null
                              ? formatMobileCardTitle(
                                  copy.cardTitles.customer,
                                  row.id,
                                )
                              : row.name
                          }
                          onClick={
                            href ? () => router.push(href) : undefined
                          }
                        >
                          <MobileTableDetailRow
                            label={customers.topColumns.customer}
                            value={row.name}
                          />
                          <MobileTableDetailRow
                            label={customers.topColumns.orders}
                            value={
                              <span className="tabular-nums">{row.orders}</span>
                            }
                          />
                          <MobileTableDetailRow
                            label={customers.topColumns.spent}
                            value={
                              <span className="font-semibold tabular-nums">
                                {formatUzs(row.spent)}
                                {copy.currencySuffix}
                              </span>
                            }
                          />
                          <MobileTableDetailRow
                            label={customers.topColumns.avg}
                            value={
                              <span className="tabular-nums">
                                {formatUzs(row.avg)}
                                {copy.currencySuffix}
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
                          <th className="pb-3 pr-3 font-medium">
                            {customers.topColumns.customer}
                          </th>
                          <th className="pb-3 pr-3 font-medium">
                            {customers.topColumns.orders}
                          </th>
                          <th className="pb-3 pr-3 font-medium">
                            {customers.topColumns.spent}
                          </th>
                          <th className="pb-3 font-medium">
                            {customers.topColumns.avg}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {topCustomers.slice(0, 5).map((row) => {
                          const href =
                            row.id != null
                              ? `/dashboard/customers/${row.id}`
                              : null;
                          return (
                            <tr key={row.key} className="group">
                              <td className="p-0">
                                <TableRowLink
                                  href={href}
                                  focusable
                                  className="block py-3.5 pr-3 text-sm font-medium text-ink transition-colors group-hover:text-accent"
                                >
                                  {row.name}
                                </TableRowLink>
                              </td>
                              <td className="p-0">
                                <TableRowLink
                                  href={href}
                                  className="block py-3.5 pr-3 text-sm tabular-nums text-ink"
                                >
                                  {row.orders}
                                </TableRowLink>
                              </td>
                              <td className="p-0">
                                <TableRowLink
                                  href={href}
                                  className="block py-3.5 pr-3 text-sm font-semibold tabular-nums text-ink"
                                >
                                  {formatUzs(row.spent)}
                                  {copy.currencySuffix}
                                </TableRowLink>
                              </td>
                              <td className="p-0">
                                <TableRowLink
                                  href={href}
                                  className="block py-3.5 text-sm tabular-nums text-ink"
                                >
                                  {formatUzs(row.avg)}
                                  {copy.currencySuffix}
                                </TableRowLink>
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

            <div className="self-start max-sm:order-first sm:sticky sm:top-4 xl:hidden">
              <DonutStatPanel
                title={customers.typesTitle}
                centerLabel={customerTypesTotal}
                centerSubLabel={customers.typesCenter}
                gradient={customerTypesGradient}
                items={customerTypes.map((item) => ({
                  key: item.key,
                  label: item.label,
                  percent: item.percent,
                  tone: item.tone,
                }))}
                empty={
                  customerTypes.length === 0 ? (
                    <PanelEmptyState
                      icon={Users}
                      title={copy.empty.customerTypes.title}
                      description={copy.empty.customerTypes.description}
                    />
                  ) : null
                }
              />
            </div>
          </div>
        </>
      ) : null}

      {tab === "sales" && apiSales != null ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {salesKpis.map((kpi) => (
              <div key={kpi.key} className="rounded-2xl bg-surface p-4">
                <p className="text-xs font-medium text-muted">{kpi.label}</p>
                <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-ink sm:text-2xl">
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

          <div className="grid items-stretch gap-4 xl:grid-cols-[minmax(0,1fr)_16rem]">
            <section className="min-w-0 rounded-2xl bg-surface p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-ink sm:text-base">
                  {sales.dynamicsTitle}
                </h2>
                <DashboardFilterTabs
                  aria-label={sales.dynamicsTitle}
                  className="gap-1.5"
                  bleed={false}
                >
                  {GRANULARITY_ORDER.map((key) => {
                    const active = granularity === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setGranularity(key)}
                        className={cn(
                          "inline-flex h-8 shrink-0 items-center rounded-full px-3 text-xs font-medium transition-colors",
                          active
                            ? "bg-accent text-on-accent"
                            : "bg-inset text-muted hover:text-ink",
                        )}
                      >
                        {sales.granularity[key]}
                      </button>
                    );
                  })}
                </DashboardFilterTabs>
              </div>

              <TrendChart
                className="h-[300px] w-full"
                labels={salesSeries.labels}
                values={salesSeries.values}
                ariaLabel={sales.dynamicsTitle}
                valueFormat="money"
                locale={locale}
              />
            </section>

            <div className="hidden h-full min-h-0 xl:block">
              <DonutStatPanel
                title={sales.statusesTitle}
                centerLabel={salesStatusesTotal}
                gradient={salesDonutGradient}
                items={salesStatuses.map((item) => ({
                  key: item.key,
                  label: item.label,
                  percent: item.percent,
                  tone: item.tone,
                }))}
              />
            </div>
          </div>

          <div className="grid items-start gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(14rem,16rem)] xl:grid-cols-1">
            <section className="min-w-0 rounded-2xl bg-surface p-4 max-sm:order-last sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-ink sm:text-base">
                  {sales.recentTitle}
                </h2>
                <PanelViewAllLink
                  href={ordersHref}
                  label={sales.recentViewAll}
                />
              </div>
              {recentOrders.length === 0 ? (
                <PanelEmptyState
                  icon={ShoppingBag}
                  title={copy.empty.recentOrders.title}
                  description={copy.empty.recentOrders.description}
                />
              ) : (
                <>
                  <MobileTableCardList tone="inset" beside>
                    {recentOrders.slice(0, 5).map((row) => {
                      const href = `/dashboard/orders/${row.orderId}`;
                      const StatusIcon = StatusBadgeIcon[row.status];
                      return (
                        <MobileTableCard
                          key={`${row.orderId}-${row.id}`}
                          title={formatMobileCardTitle(
                            copy.cardTitles.order,
                            row.id,
                          )}
                          onClick={() => router.push(href)}
                        >
                          <MobileTableDetailRow
                            label={sales.recentColumns.id}
                            value={
                              <span className="font-semibold tabular-nums">
                                {formatOrderRef(row.id)}
                              </span>
                            }
                          />
                          <MobileTableDetailRow
                            label={sales.recentColumns.customer}
                            value={row.customer}
                          />
                          <MobileTableDetailRow
                            label={sales.recentColumns.amount}
                            value={
                              <span className="font-semibold tabular-nums">
                                {formatUzs(row.amount)}
                                {copy.currencySuffix}
                              </span>
                            }
                          />
                          <MobileTableDetailRow
                            label={sales.recentColumns.status}
                            value={
                              <span
                                className={cn(
                                  "inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold",
                                  statusBadgeTone[row.status],
                                )}
                              >
                                <StatusIcon
                                  className="h-3.5 w-3.5"
                                  strokeWidth={2.25}
                                  aria-hidden
                                />
                                {sales.recentStatuses[row.status]}
                              </span>
                            }
                          />
                          <MobileTableDetailRow
                            label={sales.recentColumns.date}
                            value={row.date}
                          />
                        </MobileTableCard>
                      );
                    })}
                  </MobileTableCardList>
                  <div className="hidden overflow-x-auto lg:block">
                    <table className="w-full min-w-[28rem] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-border text-xs font-medium text-muted">
                          <th className="pb-3 pr-3 font-medium">
                            {sales.recentColumns.id}
                          </th>
                          <th className="pb-3 pr-3 font-medium">
                            {sales.recentColumns.customer}
                          </th>
                          <th className="pb-3 pr-3 font-medium">
                            {sales.recentColumns.amount}
                          </th>
                          <th className="pb-3 pr-3 font-medium">
                            {sales.recentColumns.status}
                          </th>
                          <th className="pb-3 font-medium">
                            {sales.recentColumns.date}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {recentOrders.slice(0, 5).map((row) => {
                          const href = `/dashboard/orders/${row.orderId}`;
                          const warm = () => warmDashboardRoute(href);
                          const StatusIcon = StatusBadgeIcon[row.status];
                          return (
                          <tr key={`${row.orderId}-${row.id}`} className="group">
                            <td className="p-0">
                              <LocalizedLink
                                href={href}
                                prefetch
                                onPointerEnter={warm}
                                onFocus={warm}
                                className="block py-3.5 pr-3 text-xs font-semibold tabular-nums text-ink transition-colors group-hover:text-accent"
                              >
                                {formatOrderRef(row.id)}
                              </LocalizedLink>
                            </td>
                            <td className="p-0">
                              <LocalizedLink
                                href={href}
                                prefetch
                                tabIndex={-1}
                                onPointerEnter={warm}
                                className="block py-3.5 pr-3 text-sm text-ink"
                              >
                                {row.customer}
                              </LocalizedLink>
                            </td>
                            <td className="p-0">
                              <LocalizedLink
                                href={href}
                                prefetch
                                tabIndex={-1}
                                onPointerEnter={warm}
                                className="block py-3.5 pr-3 text-sm font-semibold tabular-nums text-ink"
                              >
                                {formatUzs(row.amount)}
                                {copy.currencySuffix}
                              </LocalizedLink>
                            </td>
                            <td className="p-0">
                              <LocalizedLink
                                href={href}
                                prefetch
                                tabIndex={-1}
                                onPointerEnter={warm}
                                className="flex py-3.5 pr-3"
                              >
                                <span
                                  className={cn(
                                    "inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold",
                                    statusBadgeTone[row.status],
                                  )}
                                >
                                  <StatusIcon
                                    className="h-3.5 w-3.5"
                                    strokeWidth={2.25}
                                    aria-hidden
                                  />
                                  {sales.recentStatuses[row.status]}
                                </span>
                              </LocalizedLink>
                            </td>
                            <td className="p-0">
                              <LocalizedLink
                                href={href}
                                prefetch
                                tabIndex={-1}
                                onPointerEnter={warm}
                                className="block py-3.5 text-sm text-muted"
                              >
                                {row.date}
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

            <div className="self-start max-sm:order-first sm:sticky sm:top-4 xl:hidden">
              <DonutStatPanel
                title={sales.statusesTitle}
                centerLabel={salesStatusesTotal}
                gradient={salesDonutGradient}
                items={salesStatuses.map((item) => ({
                  key: item.key,
                  label: item.label,
                  percent: item.percent,
                  tone: item.tone,
                }))}
              />
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
