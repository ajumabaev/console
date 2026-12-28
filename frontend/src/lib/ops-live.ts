import { fetchOpsCustomers, fetchOpsOrders } from "@/lib/ops-api";
import { fetchQueryCache, isQueryCacheFresh, peekQueryCache } from "@/lib/query-cache";
import { periodMaxDays, type PeriodKey } from "@/lib/table-filters";
import type { OpsProject } from "@/types/ops";

export const OPS_TABLE_PAGE_SIZE = 6;
export const OPS_ORDERS_STALE_MS = 3_000;
export const OPS_CUSTOMERS_STALE_MS = 4_000;

export type OpsListSection = "orders" | "customers";

export function opsOrdersKey(
  project: OpsProject,
  page: number,
  q: string,
  status: string,
  period: PeriodKey,
): string {
  return `ops-orders:v6:${project}:${page}:${q}:${status}:${period}`;
}

export function opsCustomersKey(
  project: OpsProject,
  page: number,
  q: string,
  status: string,
  period: PeriodKey,
): string {
  return `ops-customers:v5:${project}:${page}:${q}:${status}:${period}`;
}

export function opsDefaultListKey(section: OpsListSection, project: OpsProject): string {
  return section === "orders"
    ? opsOrdersKey(project, 1, "", "all", "all")
    : opsCustomersKey(project, 1, "", "all", "all");
}

function loadDefaultList(section: OpsListSection, project: OpsProject): Promise<unknown> {
  const key = opsDefaultListKey(section, project);
  const params = {
    limit: OPS_TABLE_PAGE_SIZE,
    offset: 0,
    q: "",
    status: "",
    days: periodMaxDays("all") ?? 0,
  };
  const request: Promise<unknown> =
    section === "orders"
      ? fetchQueryCache(key, () => fetchOpsOrders(project, params), { keepEqual: true })
      : fetchQueryCache(key, () => fetchOpsCustomers(project, params), { keepEqual: true });
  return request.catch(() => undefined);
}

/** Fetch the default first page only when it is not cached yet. */
export async function warmOpsList(section: OpsListSection, project: OpsProject): Promise<void> {
  if (peekQueryCache(opsDefaultListKey(section, project)) !== undefined) return;
  await loadDefaultList(section, project);
}

/** Refresh the default first page in the background when it is missing or stale. */
export function refreshOpsListIfStale(section: OpsListSection, project: OpsProject): void {
  const staleMs = section === "orders" ? OPS_ORDERS_STALE_MS : OPS_CUSTOMERS_STALE_MS;
  if (isQueryCacheFresh(opsDefaultListKey(section, project), staleMs)) return;
  void loadDefaultList(section, project);
}
