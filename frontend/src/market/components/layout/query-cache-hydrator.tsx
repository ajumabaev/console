"use client";

import { useLayoutEffect } from "react";

import { hydratePersistedQueryCache } from "@/market/lib/query-cache";

/**
 * Restores the sessionStorage query-cache snapshot right after hydration.
 *
 * Must render BEFORE the page subtree: effects run child-first and sibling-in-order, so an
 * earlier sibling's layout effect runs before the page's `useCachedQuery` layout effect.
 * Then the page re-peeks the cache before the first paint and shows data, not a skeleton.
 * (Doing it in the shell's own `useEffect` was too late — pages had already committed
 * their cold state.)
 */
export function QueryCacheHydrator() {
  useLayoutEffect(() => {
    hydratePersistedQueryCache();
  }, []);
  return null;
}
