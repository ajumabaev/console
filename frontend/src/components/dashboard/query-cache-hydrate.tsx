"use client";

import { useLayoutEffect } from "react";

import { setProfileAvatarUrl } from "@/lib/profile-avatar-store";
import {
  invalidateQueryCache,
  QUERY_KEYS,
  peekQueryCache,
  writeQueryCache,
} from "@/lib/query-cache";
import type {
  MeShellResponse,
  OrdersListResponse,
  PublicConfigResponse,
  StoresListResponse,
} from "@/types/api";

type QueryCacheHydrateProps = {
  meShell?: MeShellResponse | null;
  orders?: OrdersListResponse | null;
  stores?: StoresListResponse | null;
  publicConfig?: PublicConfigResponse | null;
};

function syncSeedFromProps({
  meShell,
  orders,
  stores,
  publicConfig,
}: QueryCacheHydrateProps): void {
  if (typeof window === "undefined") return;
  if (meShell) {
    const prev = peekQueryCache<MeShellResponse>(QUERY_KEYS.meShell);
    if (prev && prev.id !== meShell.id) {
      invalidateQueryCache();
    }
    writeQueryCache(QUERY_KEYS.meShell, meShell);
    if (meShell.photo_url) setProfileAvatarUrl(meShell.photo_url);
    else setProfileAvatarUrl(null);
  }
  if (orders) writeQueryCache(QUERY_KEYS.orders, orders);
  if (stores) writeQueryCache(QUERY_KEYS.stores, stores);
  if (publicConfig) writeQueryCache(QUERY_KEYS.publicConfig, publicConfig);
}

/** Seeds in-memory query-cache from RSC props before child render (client). */
export function QueryCacheHydrate(props: QueryCacheHydrateProps) {
  syncSeedFromProps(props);

  useLayoutEffect(() => {
    syncSeedFromProps(props);
  }, [props]);

  return null;
}