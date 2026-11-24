"use client";

import { Suspense, type ReactNode } from "react";

import { PrimaryTabPanels } from "@/market/components/layout/primary-tab-panels";
import { ShopRouteLoading } from "@/market/components/layout/shop-route-loading";
import { useStorefrontTabOptional } from "@/market/components/layout/storefront-tab-provider";

export function StorefrontViewport({ children }: { children: ReactNode }) {
  const tab = useStorefrontTabOptional();

  if (tab?.isShowingPrimaryTabs) {
    return <PrimaryTabPanels activeTab={tab.activeTab} />;
  }

  if (tab?.isTabShell && tab.viewLayer === "stack") {
    return <Suspense fallback={<ShopRouteLoading />}>{children}</Suspense>;
  }

  return <>{children}</>;
}