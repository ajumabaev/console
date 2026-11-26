"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { useStorefrontPath } from "@/market/lib/use-storefront-path";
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
  const path = useStorefrontPath();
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
    path === "/search" ||
    path === "/checkout/pickup/search" ||
    path === "/checkout/delivery/search";

  // Classic tabs (home / search / cart / orders) belong only to these root pages (catalog = home
  // with a category chip). Everywhere else the bar exists only when the page owns a CTA.
  const isClassicNavPage = isHome || isCatalog || path === "/cart" || path === "/orders";

  const showBottomNav =
    (isClassicNavPage || Boolean(pageCta)) &&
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
          <BottomNavSpacer />
          <MobileBottomNav />
        </>
      ) : null}
    </>
  );
}

/**
 * In-flow twin of the fixed pill. Takes space only when the page is taller than the
 * viewport, so short pages don't get an empty band under their content.
 */
function BottomNavSpacer() {
  const ref = useRef<HTMLDivElement>(null);
  const [needed, setNeeded] = useState(false);

  useEffect(() => {
    const measure = () => {
      const el = ref.current;
      if (!el) return;
      // Spacer top = end of the page content; its own height does not move it, so no feedback loop.
      const contentBottom = el.getBoundingClientRect().top + window.scrollY;
      setNeeded(contentBottom > window.innerHeight);
    };
    measure();
    // `.market-root` has no fixed height, so it tracks content size (body is pinned to 100% in TG).
    const root = (document.querySelector(".market-root") as HTMLElement | null) || document.body;
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(root);
    window.addEventListener("resize", measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none w-full shrink-0 select-none"
      style={needed ? { height: "var(--bottom-nav-h)", minHeight: "var(--bottom-nav-h)" } : { height: 0 }}
    />
  );
}