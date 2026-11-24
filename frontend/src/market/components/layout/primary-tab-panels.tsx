"use client";

import { Suspense, useEffect, useState } from "react";

import { CatalogPageClient } from "@/market/components/catalog/catalog-page-client";
import { CartView } from "@/market/components/cart/cart-view";
import { OrdersView } from "@/market/components/profile/orders-view";
import { SearchPageClient } from "@/market/components/search/search-page-client";
import { SearchPageLoading } from "@/market/components/search/search-page-loading";
import type { StorefrontTabId } from "@/market/lib/storefront-tabs";
import { cn } from "@/market/lib/cn";

function TabPanel({
  id,
  activeTab,
  children,
}: {
  id: StorefrontTabId;
  activeTab: StorefrontTabId;
  children: React.ReactNode;
}) {
  const active = id === activeTab;
  if (!active) return null;
  return (
    <div
      id={`storefront-tab-${id}`}
      role="tabpanel"
      className={cn("storefront-tab-panel")}
    >
      {children}
    </div>
  );
}

/**
 * TG tab-shell — mount a tab's tree only after first visit (avoids hidden CartView
 * stealing bottom CTA + extra loading flashes).
 */
export function PrimaryTabPanels({ activeTab }: { activeTab: StorefrontTabId }) {
  const [visited, setVisited] = useState<Set<StorefrontTabId>>(() => new Set([activeTab]));

  useEffect(() => {
    setVisited((prev) => {
      if (prev.has(activeTab)) return prev;
      const next = new Set(prev);
      next.add(activeTab);
      return next;
    });
  }, [activeTab]);

  return (
    <div className="storefront-tab-panels">
      {visited.has("home") ? (
        <TabPanel id="home" activeTab={activeTab}>
          <CatalogPageClient categorySlug={null} />
        </TabPanel>
      ) : null}
      {visited.has("search") ? (
        <TabPanel id="search" activeTab={activeTab}>
          <Suspense fallback={<SearchPageLoading />}>
            <SearchPageClient />
          </Suspense>
        </TabPanel>
      ) : null}
      {visited.has("cart") ? (
        <TabPanel id="cart" activeTab={activeTab}>
          <CartView panelActive />
        </TabPanel>
      ) : null}
      {visited.has("orders") ? (
        <TabPanel id="orders" activeTab={activeTab}>
          <OrdersView />
        </TabPanel>
      ) : null}
    </div>
  );
}