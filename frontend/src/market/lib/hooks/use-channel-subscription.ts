"use client";

import { useCallback } from "react";

import { apiFetch } from "@/market/lib/api";
import { useCachedQuery } from "@/market/lib/hooks/use-cached-query";

export type ChannelSubscription = {
  subscribed: boolean;
  checkable: boolean;
  channel_url: string;
  channel_title: string;
  channel_photo_url: string;
};

export function useChannelSubscription(enabled = true) {
  const fetcher = useCallback(
    () => apiFetch<ChannelSubscription>("/me/channel-subscription"),
    [],
  );
  return useCachedQuery<ChannelSubscription>("me:channel-subscription", fetcher, {
    enabled,
    staleMs: 15_000,
  });
}
