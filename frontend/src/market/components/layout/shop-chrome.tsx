"use client";

import type { ReactNode } from "react";

import {
  useStorefrontDisplayPath,
  useStorefrontTabOptional,
} from "@/market/components/layout/storefront-tab-provider";
import { CustomerFrozenBanner } from "@/market/components/layout/customer-frozen-banner";
import { DevSkeletonGate } from "@/market/components/dev/dev-skeleton-gate";
import { AppHeader } from "@/market/components/layout/app-header";
import { MobileBottomNav } from "@/market/components/layout/mobile-bottom-nav";
import { useBottomCtaState } from "@/market/lib/hooks/use-bottom-cta";
import { useHeaderTitleState } from "@/market/lib/hooks/use-page-header-title";

export function ShopChrome({
  children,
  mediaIntercept = false,
}: {
  children: ReactNode;
  mediaIntercept?: boolean;
}) {
  const path = useStorefrontDisplayPath();
  const storefrontTab = useStorefrontTabOptional();
  const pageCta = useBottomCtaState();
  const headerTitleState = useHeaderTitleState();
  const chromeHidden = headerTitleState.mode === "hidden";
  const isMedia = /^\/product\/[^/]+\/media$/.test(path);
  const isSearch =
    path === "/search" ||
    path === "/checkout/pickup/search" ||
    path === "/checkout/delivery/search";
  const isPickup = path === "/checkout/pickup";
  const isDeliveryMap = path === "/checkout/delivery";
  const isDeliveryDetails = path === "/checkout/delivery/details";
  const isProduct = /^\/product\/[^/]+$/.test(path);
  const isHome = path === "/";
  const isCatalog = path === "/catalog" || path.startsWith("/catalog/");
  const isLegalDoc =
    path === "/terms" || path === "/privacy" || path === "/cookies" || path === "/faq";
  const isOrderDetail = /^\/orders\/[^/]+$/.test(path);

  if (isMedia && !mediaIntercept) {
    return <DevSkeletonGate>{children}</DevSkeletonGate>;
  }

  // Home + catalog share chip chrome (Telegram BackButton on category); no AppHeader.
  // Success keeps header title and mounts bottom CTA via page CTA.
  const showHeader =
    !chromeHidden && !isSearch && !isProduct && !isHome && !isCatalog;
  // Order detail hides default tabs, but still mounts nav when a page CTA (e.g. Pick up) is set.
  // Delivery / pickup map pages own their floating search bar — hide default nav.
  const hideNavForSearch =
    path === "/checkout/pickup/search" ||
    path === "/checkout/delivery/search" ||
    (path === "/search" && !storefrontTab?.isShowingPrimaryTabs);

  const showBottomNav =
    !chromeHidden &&
    !hideNavForSearch &&
    !isPickup &&
    !isDeliveryMap &&
    !isLegalDoc &&
    (!isOrderDetail || Boolean(pageCta)) &&
    (!isDeliveryDetails || Boolean(pageCta));

  return (
    <>
      <CustomerFrozenBanner />
      {showHeader ? <AppHeader /> : null}
      <DevSkeletonGate>{children}</DevSkeletonGate>
      {showBottomNav ? (
        <>
          {/* In-flow twin of the fixed pill — height synced via ResizeObserver on the nav. */}
          <div
            aria-hidden
            className="pointer-events-none w-full shrink-0 select-none"
            style={{ height: "var(--bottom-nav-h)", minHeight: "var(--bottom-nav-h)" }}
          />
          <MobileBottomNav />
        </>
      ) : null}
    </>
  );
}
