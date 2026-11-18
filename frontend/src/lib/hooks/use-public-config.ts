"use client";

import { fetchPublicConfig } from "@/lib/api-queries";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { QUERY_KEYS } from "@/lib/query-cache";

/** Client fetch for GET /api/public/config with memory cache. */
export function usePublicConfig(enabled = true) {
  return useCachedQuery(QUERY_KEYS.publicConfig, fetchPublicConfig, {
    staleMs: 60_000,
    enabled,
  });
}
