"use client";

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
  fetchCustomersList,
  fetchMeSettings,
  fetchOrdersList,
  fetchOverview,
  fetchProductsList,
} from "@/lib/api-queries";
import { fetchQueryCache, QUERY_KEYS } from "@/lib/query-cache";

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
export function warmDashboardRoute(href: string): void {
  if (typeof window === "undefined") return;

  const bare = bareDashboardPath(href);

  if (bare === "/dashboard") {
    run(() =>
      fetchQueryCache(QUERY_KEYS.overview("7d"), () => fetchOverview("7d")),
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
  if (bare === "/dashboard/analytics") {
    run(async () => {
      await Promise.allSettled([
        fetchQueryCache(QUERY_KEYS.analyticsOverview("7d"), () =>
          fetchAnalyticsOverview("7d"),
        ),
        fetchQueryCache(QUERY_KEYS.analyticsSales("7d", "day"), () =>
          fetchAnalyticsSales("7d", "day"),
        ),
        fetchQueryCache(QUERY_KEYS.analyticsProducts("7d", "profitable"), () =>
          fetchAnalyticsProducts("7d", "profitable"),
        ),
        fetchQueryCache(QUERY_KEYS.analyticsCustomers("7d", "new"), () =>
          fetchAnalyticsCustomers("7d", "new"),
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

/** Boot idle layer: warm primary dashboard APIs in the background. */
export function warmDashboardApp(): void {
  if (typeof window === "undefined") return;
  for (const href of DASHBOARD_PRIMARY_ROUTES) {
    warmDashboardRoute(href);
  }
}

/** Secondary idle layer: analytics / bot / settings payloads. */
export function warmDashboardSecondary(): void {
  if (typeof window === "undefined") return;
  for (const href of DASHBOARD_SECONDARY_ROUTES) {
    warmDashboardRoute(href);
  }
}

/** Warm routes near the current nav item (prev/next + current). */
export function warmDashboardNeighbors(currentHref: string): void {
  if (typeof window === "undefined") return;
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
