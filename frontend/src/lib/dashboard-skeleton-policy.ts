/**
 * When to show full-page/table skeletons in the dashboard.
 * Soft-nav with warm cache → keep painting cached UI (SPA feel).
 */
export function showDashboardColdSkeleton(
  loading: boolean,
  data: unknown,
  opts?: { allowWhileRefreshing?: boolean; refreshing?: boolean },
): boolean {
  if (data !== undefined) return false;
  if (!loading) return false;
  if (opts?.refreshing && !opts?.allowWhileRefreshing) return false;
  return true;
}