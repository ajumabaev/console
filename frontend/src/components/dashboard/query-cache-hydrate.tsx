"use client";

import { useLayoutEffect } from "react";

import { setProfileAvatarUrl } from "@/lib/profile-avatar-store";
import { QUERY_KEYS, writeQueryCache } from "@/lib/query-cache";
import type {
  MeShellResponse,
  PublicConfigResponse,
  StoresListResponse,
} from "@/types/api";

type QueryCacheHydrateProps = {
  meShell?: MeShellResponse | null;
  stores?: StoresListResponse | null;
  publicConfig?: PublicConfigResponse | null;
};

/** Seeds in-memory query-cache from RSC props before paint. */
export function QueryCacheHydrate({
  meShell,
  stores,
  publicConfig,
}: QueryCacheHydrateProps) {
  useLayoutEffect(() => {
    if (meShell) {
      writeQueryCache(QUERY_KEYS.meShell, meShell);
      if (meShell.photo_url) setProfileAvatarUrl(meShell.photo_url);
    }
    if (stores) writeQueryCache(QUERY_KEYS.stores, stores);
    if (publicConfig) writeQueryCache(QUERY_KEYS.publicConfig, publicConfig);
  }, [meShell, stores, publicConfig]);

  return null;
}
