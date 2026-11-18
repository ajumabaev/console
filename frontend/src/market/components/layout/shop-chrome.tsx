"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { DevSkeletonGate } from "@/market/components/dev/dev-skeleton-gate";
import { AppHeader } from "@/market/components/layout/app-header";
import { MobileBottomNav } from "@/market/components/layout/mobile-bottom-nav";
import { useBottomCtaState } from "@/market/lib/hooks/use-bottom-cta";
import { stripLocale } from "@/market/lib/i18n/locale";

export function ShopChrome({
  children,
  mediaIntercept = false,
}: {
  children: ReactNode;
  mediaIntercept?: boolean;
}) {
  const pathname = usePathname();
  const path = stripLocale(pathname);
  const pageCta = useBottomCtaState();
  const isMedia = /^\/product\/[^/]+\/media$/.test(path);
  const isSearch = path === "/search" || path === "/checkout/pickup/search";
  const isPickup = path === "/checkout/pickup";
  const isProduct = /^\/product\/[^/]+$/.test(path);
  const isHome = path === "/";
  const isCatalog = path === "/catalog" || path.startsWith("/catalog/");
  const isLegalDoc =
    path === "/terms" || path === "/privacy" || path === "/cookies" || path === "/faq";
  const isOrderDetail = /^\/orders\/[^/]+$/.test(path);
  const isOrderSuccess = /^\/orders\/[^/]+\/success$/.test(path);

  if (isMedia && !mediaIntercept) {
    return <DevSkeletonGate>{children}</DevSkeletonGate>;
  }

  // Home + catalog share chip chrome (Telegram BackButton on category); no AppHeader.
  const showHeader = !isSearch && !isProduct && !isHome && !isCatalog;
  // Order detail hides default tabs, but still mounts nav when a page CTA (e.g. Pick up) is set.
  const showBottomNav =
    !isSearch &&
    !isPickup &&
    !isLegalDoc &&
    !isOrderSuccess &&
    (!isOrderDetail || Boolean(pageCta));

  return (
    <>
      {showHeader ? <AppHeader /> : null}
      <DevSkeletonGate>{children}</DevSkeletonGate>
      {showBottomNav ? <MobileBottomNav /> : null}
    </>
  );
}
