"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { useForceSkeleton } from "@/market/components/dev/dev-tools-context";
import { OrdersPageLoading, ProfileSettingsLoading } from "@/market/components/profile/profile-route-loading";
import { SearchPageLoading } from "@/market/components/search/search-page-loading";
import {
  CartPageSkeleton,
  CatalogPageSkeleton,
  CheckoutPageSkeleton,
  HomePageSkeleton,
  LegalPageSkeleton,
  OrderDetailPageSkeleton,
  OrderSuccessPageSkeleton,
  ProductPageSkeleton,
  ProfileHubSkeleton,
} from "@/market/components/ui/skeleton";
import { stripLocale } from "@/market/lib/i18n/locale";

function skeletonForPath(path: string): ReactNode {
  if (path === "/") {
    return (
      <main
        className="bg-cream"
        style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + var(--tg-safe-top, 0px))" }}
      >
        <HomePageSkeleton />
      </main>
    );
  }
  if (path === "/terms" || path === "/privacy" || path === "/cookies" || path === "/faq") {
    return <LegalPageSkeleton />;
  }
  if (path === "/search") {
    return <SearchPageLoading />;
  }
  if (path === "/catalog" || path.startsWith("/catalog/")) {
    return (
      <main className="bg-cream pt-[var(--header-h)]">
        <CatalogPageSkeleton />
      </main>
    );
  }
  if (path.startsWith("/product/")) {
    return <ProductPageSkeleton />;
  }
  if (path === "/cart") {
    return <CartPageSkeleton />;
  }
  if (path === "/checkout") {
    return <CheckoutPageSkeleton />;
  }
  if (path === "/profile") {
    return <ProfileHubSkeleton />;
  }
  if (path === "/orders") {
    return (
      <main className="bg-cream pt-[var(--header-h)] pb-[var(--bottom-nav-h)]">
        <OrdersPageLoading />
      </main>
    );
  }
  if (/^\/orders\/[^/]+\/success$/.test(path)) {
    return (
      <main className="bg-cream pt-[var(--header-h)]">
        <OrderSuccessPageSkeleton />
      </main>
    );
  }
  if (path.startsWith("/orders/")) {
    return (
      <main className="bg-cream pt-[var(--header-h)]">
        <OrderDetailPageSkeleton />
      </main>
    );
  }
  if (path === "/settings" || path === "/profile/edit" || path === "/profile/settings") {
    return (
      <main className="bg-cream pt-[var(--header-h)] pb-[var(--bottom-nav-h)]">
        <ProfileSettingsLoading />
      </main>
    );
  }
  return (
    <main className="bg-cream pt-[var(--header-h)]">
      <CatalogPageSkeleton />
    </main>
  );
}

/** Routes that register a bottom CTA via `useBottomCta` — keep them mounted under the skeleton. */
function keepsBottomCta(path: string): boolean {
  return (
    path.startsWith("/product/") ||
    path === "/cart" ||
    path === "/checkout" ||
    /^\/orders\/[^/]+$/.test(path)
  );
}

/** When force-skeleton is on, swap page body for the matching route skeleton. */
export function DevSkeletonGate({ children }: { children: ReactNode }) {
  const force = useForceSkeleton();
  const pathname = usePathname();
  const path = stripLocale(pathname || "/");

  if (!force) return children;

  // Product / cart / checkout register the bottom CTA in effects. Unmounting them
  // clears the CTA and leaves the default tab bar — keep the real page mounted
  // (visually hidden) so chrome stays correct while the skeleton is previewed.
  if (keepsBottomCta(path)) {
    return (
      <>
        <div className="hidden" aria-hidden>
          {children}
        </div>
        {skeletonForPath(path)}
      </>
    );
  }

  return <>{skeletonForPath(path)}</>;
}
