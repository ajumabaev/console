/**
 * Central cache invalidation map for market client query cache.
 * Call these after mutations — views with `revalidate: "on-invalidate"` refetch only then.
 */
import { invalidateQueryCache, markQueryCacheStale } from "@/market/lib/query-cache";

export function invalidateCatalogCache(): void {
  markQueryCacheStale("catalog:");
  markQueryCacheStale("search:");
  markQueryCacheStale("nav:");
}

export function invalidateProductCache(slug?: string): void {
  if (slug) {
    invalidateQueryCache(`product:detail:`);
    markQueryCacheStale(`product:detail:`);
    markQueryCacheStale(`product:related:`);
    return;
  }
  markQueryCacheStale("product:");
}

export function invalidateCartCache(): void {
  markQueryCacheStale("cart:");
}

export function invalidateOrdersCache(): void {
  invalidateQueryCache("orders:");
}

export function invalidateAfterCheckout(): void {
  invalidateCatalogCache();
  invalidateCartCache();
  invalidateOrdersCache();
}