"use client";

import type { ReactNode } from "react";

import { PrimaryTabPanels } from "@/market/components/layout/primary-tab-panels";
import { useStorefrontTabOptional } from "@/market/components/layout/storefront-tab-provider";

export function StorefrontViewport({ children }: { children: ReactNode }) {
  const tab = useStorefrontTabOptional();

  if (tab?.isShowingPrimaryTabs) {
    return <PrimaryTabPanels activeTab={tab.activeTab} />;
  }

  return <>{children}</>;
}