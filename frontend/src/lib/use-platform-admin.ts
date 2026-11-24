"use client";

import { QUERY_KEYS, peekQueryCache } from "@/lib/query-cache";
import type { MeShellResponse } from "@/types/api";

/** Non-React modules only (warm prefetch). UI: `useIsPlatformAdmin()` from dashboard-identity. */
export function peekIsPlatformAdmin(): boolean {
  const me = peekQueryCache<MeShellResponse>(QUERY_KEYS.meShell);
  if (!me?.permissions) return false;
  return Boolean(me.is_platform_admin);
}