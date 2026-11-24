"use client";

import { Suspense } from "react";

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
  return (
    <div
      id={`storefront-tab-${id}`}
      role="tabpanel"
      aria-hidden={!active}
      hidden={!active}
      className={cn(!active && "hidden")}
    >
      {children}
    </div>
  );
}

/** Bottom-tab views — no Next.js route transition on TG mobile. */
export function PrimaryTabPanels({ activeTab }: { activeTab: StorefrontTabId }) {
  return (
    <div className="storefront-tab-panels">
      <TabPanel id="home" activeTab={activeTab}>
        <CatalogPageClient categorySlug={null} />
      </TabPanel>
      <TabPanel id="search" activeTab={activeTab}>
        <Suspense fallback={<SearchPageLoading />}>
          <SearchPageClient />
        </Suspense>
      </TabPanel>
      <TabPanel id="cart" activeTab={activeTab}>
        <CartView />
      </TabPanel>
      <TabPanel id="orders" activeTab={activeTab}>
        <OrdersView />
      </TabPanel>
    </div>
  );
}