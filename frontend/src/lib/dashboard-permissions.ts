import type { DashboardNavKey } from "@/content/dashboard/messages";
import { PLATFORM_DASHBOARD_NAV_ORDER } from "@/content/dashboard/messages";

/**
 * Permission strings from GET /api/me that unlock a nav item.
 * Empty array = always visible when permissions are known.
 * `isPlatformAdmin` → full platform shell nav (stores/bots).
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

const MERCHANT_SAFE_NAV: DashboardNavKey[] = ["home"];

export function filterDashboardNav(
  keys: readonly DashboardNavKey[],
  permissions: readonly string[] | null | undefined,
  options?: { isPlatformAdmin?: boolean; identityReady?: boolean },
): DashboardNavKey[] {
  const platformAdmin = Boolean(
    options?.identityReady && options?.isPlatformAdmin,
  );
  if (platformAdmin) return [...PLATFORM_DASHBOARD_NAV_ORDER];

  // Session `me:shell` may be restored before React identity state — use permissions when present.
  if (!options?.identityReady && permissions == null) return [...MERCHANT_SAFE_NAV];

  if (permissions == null) return [...MERCHANT_SAFE_NAV];

  const set = new Set(permissions);
  return keys.filter((key) => {
    const required = NAV_PERMISSIONS[key];
    if (required.length === 0) return true;
    return required.some((perm) => set.has(perm));
  });
}