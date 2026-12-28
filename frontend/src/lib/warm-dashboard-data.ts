"use client";

import { getReportingTimezone } from "@/lib/reporting-timezone";
import {
  fetchAnalyticsCustomers,
  fetchAnalyticsOverview,
  fetchAnalyticsProducts,
  fetchAnalyticsSales,
  fetchBillingSummary,
  fetchBot,
  fetchBotBroadcasts,
  fetchBotCommands,
  fetchBotEvents,
  fetchCategoriesList,
  fetchCategory,
  fetchCustomer,
  fetchCustomersList,
  fetchMeSettings,
  fetchOrder,
  fetchOrdersList,
  fetchOverview,
  fetchPlatformCategoriesList,
  fetchPlatformCustomersList,
  fetchPlatformOrdersList,
  fetchPlatformOverview,
  fetchPlatformProductsList,
  fetchPlatformAnalyticsOverview,
  fetchPlatformAnalyticsSales,
  fetchPlatformAnalyticsProducts,
  fetchPlatformAnalyticsCustomers,
  fetchProduct,
  fetchProductsList,
} from "@/lib/api-queries";
import { isPlatformDataEnabled, isStoreDataEnabled } from "@/lib/dashboard-gate";
import { fetchQueryCache, QUERY_KEYS, peekQueryCache } from "@/lib/query-cache";
import type { MeShellResponse } from "@/types/api";

export const DASHBOARD_PRIMARY_ROUTES = [
  "/dashboard",
  "/dashboard/orders",
  "/dashboard/products",
  "/dashboard/categories",
  "/dashboard/customers",
] as const;

export const DASHBOARD_SECONDARY_ROUTES = [
  "/dashboard/analytics",
  "/dashboard/bot",
  "/dashboard/settings",
] as const;

function run(fn: () => Promise<unknown>): void {
  void fn().catch(() => undefined);
}

function bareDashboardPath(href: string): string {
  const path = href.split("?")[0].replace(/\/$/, "") || "/";
  return path.replace(/^\/[a-z]{2}(?=\/|$)/, "") || "/";
}

/**
 * Idle/hover prefetch for dashboard routes — seeds query-cache so soft-nav
 * paints from cache instead of skeleton spam (NikoVella warmRouteData pattern).
 */
function peekPlatformAdmin(): boolean {
  const me = peekQueryCache<MeShellResponse>(QUERY_KEYS.meShell);
  return Boolean(me?.is_platform_admin);
}

export function warmDashboardRoute(href: string): void {
  if (typeof window === "undefined") return;
  const bare = bareDashboardPath(href);
  const platformAdmin = peekPlatformAdmin();

  if (platformAdmin) {
    if (!isPlatformDataEnabled()) return;
    if (bare === "/dashboard" || bare === "/dashboard/orders") {
      run(() =>
        fetchQueryCache(QUERY_KEYS.overview("7d", getReportingTimezone()), () =>
          fetchPlatformOverview("7d"),
        ),
      );
    }
    if (
      bare === "/dashboard/products" ||
      bare === "/dashboard/categories" ||
      bare === "/dashboard/customers"
    ) {
      run(() =>
        fetchQueryCache(`platform:products:all`, () =>
          fetchPlatformProductsList(),
        ),
      );
      run(() =>
        fetchQueryCache(`platform:categories:all`, () =>
          fetchPlatformCategoriesList(),
        ),
      );
    }
    if (bare === "/dashboard/orders") {
      run(() =>
        fetchQueryCache(`platform:orders:all`, () =>
          fetchPlatformOrdersList(),
        ),
      );
    }
    if (bare === "/dashboard/customers") {
      run(() =>
        fetchQueryCache(`platform:customers:all`, () =>
          fetchPlatformCustomersList(),
        ),
      );
    }
    if (bare === "/dashboard/analytics") {
      const tz = getReportingTimezone();
      run(async () => {
        await Promise.allSettled([
          fetchQueryCache(`platform:analytics:overview:7d:all:${tz}`, () =>
            fetchPlatformAnalyticsOverview("7d"),
          ),
          fetchQueryCache(`platform:analytics:sales:7d:day:all:${tz}`, () =>
            fetchPlatformAnalyticsSales("7d", "day"),
          ),
          fetchQueryCache(`platform:analytics:products:7d:profitable:all:${tz}`, () =>
            fetchPlatformAnalyticsProducts("7d", "profitable"),
          ),
          fetchQueryCache(`platform:analytics:customers:7d:new:all:${tz}`, () =>
            fetchPlatformAnalyticsCustomers("7d", "new"),
          ),
        ]);
      });
    }
    return;
  }

  // Plan / market gate — backend 403s these until setup is done.
  if (!isStoreDataEnabled()) return;

  if (bare === "/dashboard") {
    run(() =>
      fetchQueryCache(QUERY_KEYS.overview("7d", getReportingTimezone()), () =>
        fetchOverview("7d"),
      ),
    );
    return;
  }
  if (bare === "/dashboard/orders") {
    run(() => fetchQueryCache(QUERY_KEYS.orders, () => fetchOrdersList()));
    return;
  }
  if (bare === "/dashboard/products" || bare === "/dashboard/products/new") {
    run(() => fetchQueryCache(QUERY_KEYS.products, () => fetchProductsList()));
    run(() =>
      fetchQueryCache(QUERY_KEYS.categories, () => fetchCategoriesList()),
    );
    return;
  }
  {
    const productMatch = bare.match(/^\/dashboard\/products\/(\d+)$/);
    if (productMatch) {
      const productId = Number(productMatch[1]);
      run(() =>
        fetchQueryCache(QUERY_KEYS.categories, () => fetchCategoriesList()),
      );
      run(() =>
        fetchQueryCache(QUERY_KEYS.product(productId), () =>
          fetchProduct(productId),
        ),
      );
      return;
    }
  }
  if (
    bare === "/dashboard/categories" ||
    bare === "/dashboard/categories/new"
  ) {
    run(() =>
      fetchQueryCache(QUERY_KEYS.categories, () => fetchCategoriesList()),
    );
    return;
  }
  {
    const categoryMatch = bare.match(/^\/dashboard\/categories\/(\d+)$/);
    if (categoryMatch) {
      const categoryId = Number(categoryMatch[1]);
      run(() =>
        fetchQueryCache(QUERY_KEYS.categories, () => fetchCategoriesList()),
      );
      run(() =>
        fetchQueryCache(QUERY_KEYS.category(categoryId), () =>
          fetchCategory(categoryId),
        ),
      );
      return;
    }
  }
  if (bare === "/dashboard/customers") {
    run(() =>
      fetchQueryCache(QUERY_KEYS.customers, () => fetchCustomersList()),
    );
    return;
  }
  {
    const customerMatch = bare.match(/^\/dashboard\/customers\/(\d+)$/);
    if (customerMatch) {
      const customerId = Number(customerMatch[1]);
      run(() =>
        fetchQueryCache(QUERY_KEYS.customer(customerId), () =>
          fetchCustomer(customerId),
        ),
      );
      return;
    }
  }
  {
    const orderMatch = bare.match(/^\/dashboard\/orders\/(\d+)$/);
    if (orderMatch) {
      const orderId = Number(orderMatch[1]);
      run(() =>
        fetchQueryCache(QUERY_KEYS.order(orderId), () => fetchOrder(orderId)),
      );
      return;
    }
  }
  if (bare === "/dashboard/analytics") {
    run(async () => {
      await Promise.allSettled([
        fetchQueryCache(QUERY_KEYS.analyticsOverview("7d", getReportingTimezone()), () =>
          fetchAnalyticsOverview("7d"),
        ),
        fetchQueryCache(QUERY_KEYS.analyticsSales("7d", "day", getReportingTimezone()), () =>
          fetchAnalyticsSales("7d", "day"),
        ),
        fetchQueryCache(QUERY_KEYS.analyticsProducts("7d", "profitable", getReportingTimezone()), () =>
          fetchAnalyticsProducts("7d", "profitable"),
        ),
        fetchQueryCache(QUERY_KEYS.analyticsProducts("7d", "unpopular", getReportingTimezone()), () =>
          fetchAnalyticsProducts("7d", "unpopular"),
        ),
        fetchQueryCache(QUERY_KEYS.analyticsProducts("7d", "low_stock", getReportingTimezone()), () =>
          fetchAnalyticsProducts("7d", "low_stock"),
        ),
        fetchQueryCache(QUERY_KEYS.analyticsCustomers("7d", "new", getReportingTimezone()), () =>
          fetchAnalyticsCustomers("7d", "new"),
        ),
        fetchQueryCache(QUERY_KEYS.analyticsCustomers("7d", "active", getReportingTimezone()), () =>
          fetchAnalyticsCustomers("7d", "active"),
        ),
        fetchQueryCache(QUERY_KEYS.analyticsCustomers("7d", "total", getReportingTimezone()), () =>
          fetchAnalyticsCustomers("7d", "total"),
        ),
      ]);
    });
    return;
  }
  if (bare === "/dashboard/bot") {
    run(async () => {
      await Promise.allSettled([
        fetchQueryCache(QUERY_KEYS.bot, () => fetchBot()),
        fetchQueryCache(QUERY_KEYS.botCommands, () => fetchBotCommands()),
        fetchQueryCache(QUERY_KEYS.botEvents, () => fetchBotEvents()),
        fetchQueryCache(QUERY_KEYS.botBroadcasts, () => fetchBotBroadcasts()),
      ]);
    });
    return;
  }
  if (bare === "/dashboard/settings") {
    run(async () => {
      await Promise.allSettled([
        fetchQueryCache(QUERY_KEYS.meSettings, () => fetchMeSettings()),
        fetchQueryCache(QUERY_KEYS.billingSummary, () => fetchBillingSummary()),
      ]);
    });
  }
}

/** Two routes at a time so a dashboard open does not share one jammed connection. */
function warmHrefWaves(hrefs: readonly string[]): void {
  const size = 2;
  const gapMs = 400;
  for (let index = 0; index < hrefs.length; index += size) {
    const batch = hrefs.slice(index, index + size);
    window.setTimeout(() => {
      for (const href of batch) warmDashboardRoute(href);
    }, (index / size) * gapMs);
  }
}

/** Boot idle layer: warm primary dashboard APIs in the background. */
export function warmDashboardApp(): void {
  if (typeof window === "undefined") return;
  if (peekPlatformAdmin()) {
    if (!isPlatformDataEnabled()) return;
    warmHrefWaves(DASHBOARD_PRIMARY_ROUTES);
    return;
  }
  if (!isStoreDataEnabled()) return;
  warmHrefWaves(DASHBOARD_PRIMARY_ROUTES);
}

/** Secondary idle layer: analytics / bot / settings payloads. */
export function warmDashboardSecondary(): void {
  if (typeof window === "undefined") return;
  if (peekPlatformAdmin()) {
    if (!isPlatformDataEnabled()) return;
  } else {
    if (!isStoreDataEnabled()) return;
    warmHrefWaves(DASHBOARD_SECONDARY_ROUTES);
    return;
  }
  warmHrefWaves(DASHBOARD_SECONDARY_ROUTES);
}

/** Warm routes near the current nav item (prev/next + current). */
export function warmDashboardNeighbors(currentHref: string): void {
  if (typeof window === "undefined") return;
  if (peekPlatformAdmin()) {
    if (!isPlatformDataEnabled()) return;
    warmDashboardRoute(currentHref);
    return;
  }
  if (!isStoreDataEnabled()) return;
  const order = [
    ...DASHBOARD_PRIMARY_ROUTES,
    ...DASHBOARD_SECONDARY_ROUTES,
  ] as string[];
  const bare = bareDashboardPath(currentHref);
  const idx = order.indexOf(bare);
  if (idx < 0) {
    warmDashboardRoute(currentHref);
    return;
  }
  for (const offset of [-1, 0, 1, 2]) {
    const next = order[idx + offset];
    if (next) warmDashboardRoute(next);
  }
}
