"use client";

import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { QUERY_KEYS } from "@/lib/query-cache";

const MOCK_DELAY_MS = 380;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

/**
 * @deprecated Prefer `useCachedQuery` + `api-queries` Phase2–5 fetchers.
 * Cold-miss loading pattern for leftover mock pages.
 * Silent refresh when cache already has data — no skeleton flash.
 */
export function useDashboardMockLoad(page: string, delayMs = MOCK_DELAY_MS) {
  return useCachedQuery(
    QUERY_KEYS.dashboardMock(page),
    async () => {
      await delay(delayMs);
      return { ready: true as const };
    },
    { staleMs: 120_000 },
  );
}
