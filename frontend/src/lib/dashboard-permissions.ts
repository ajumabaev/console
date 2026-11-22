import type { DashboardNavKey } from "@/content/dashboard/messages";
import { PLATFORM_DASHBOARD_NAV_ORDER } from "@/content/dashboard/messages";

/**
 * Permission strings from GET /api/me that unlock a nav item.
 * Empty array = always visible when permissions are known.
 * When `permissions` is null/undefined, all items are shown (owner-like fallback).
 * `isPlatformAdmin` → full shell nav (no django_admin; all roles use Next dashboard).
 */
const NAV_PERMISSIONS: Record<DashboardNavKey, readonly string[]> = {
  home: [],
  orders: ["full_orders", "orders_mutate"],
  products: ["full_catalog", "catalog_crud"],
  categories: ["full_catalog", "catalog_crud"],
  customers: ["customers_read", "full_orders"],
  analytics: ["analytics", "analytics_read"],
  bot: ["bot_settings", "bot_operate_limited"],
  stores: [],
  bots: [],
  settings: ["manage_store_settings"],
};

export function filterDashboardNav(
  keys: readonly DashboardNavKey[],
  permissions: readonly string[] | null | undefined,
  options?: { isPlatformAdmin?: boolean },
): DashboardNavKey[] {
  if (options?.isPlatformAdmin) return [...PLATFORM_DASHBOARD_NAV_ORDER];
  if (!permissions) return [...keys];

  const set = new Set(permissions);
  return keys.filter((key) => {
    if (key === "stores" || key === "bots") return false;
    const required = NAV_PERMISSIONS[key];
    if (required.length === 0) return true;
    return required.some((perm) => set.has(perm));
  });
}
