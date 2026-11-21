"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { StatusPage as PlatformStatusPage } from "@/components/status/status-page";
import { StatusPage as MarketStatusPage } from "@/market/components/status-page";
import { getLandingContent } from "@/content/landing";
import {
  DEFAULT_LOCALE,
  getLocaleFromPathname,
  isLocale,
} from "@/lib/locale";
import { isLocale as isMarketLocale } from "@/market/lib/i18n/locale";
import { getActiveStoreSlug, storeSlugFromPathname } from "@/market/lib/store-slug";
import type { Locale } from "@/types/landing";

const MARKET_ROUTE_ROOTS = new Set([
  "orders",
  "cart",
  "catalog",
  "product",
  "checkout",
  "profile",
  "settings",
  "search",
  "about",
  "contact",
  "faq",
  "privacy",
  "terms",
  "cookies",
]);

function resolveLocale(pathname: string | null): Locale {
  const fromPath = pathname ? getLocaleFromPathname(pathname) : null;
  if (fromPath) return fromPath;
  if (typeof document !== "undefined" && isLocale(document.documentElement.lang)) {
    return document.documentElement.lang;
  }
  return DEFAULT_LOCALE;
}

function marketLocale(pathname: string | null): "en" | "ru" | "uz" {
  const parts = (pathname || "").split("/").filter(Boolean);
  if (parts[0] === "s" && isMarketLocale(parts[2])) return parts[2];
  if (isMarketLocale(parts[0])) return parts[0];
  return "en";
}

function isStorefrontPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  if (pathname === "/s" || pathname.startsWith("/s/")) return true;
  if (storeSlugFromPathname(pathname)) return true;
  if (typeof window !== "undefined") {
    const live = window.location.pathname;
    if (live === "/s" || live.startsWith("/s/") || storeSlugFromPathname(live)) return true;
  }
  return Boolean(getActiveStoreSlug());
}

/** `/{locale}/orders` etc. with an active store cookie → recover to `/s/{slug}/…`. */
function strayMarketHref(pathname: string | null): string | null {
  const path = pathname || (typeof window !== "undefined" ? window.location.pathname : "");
  const parts = path.split("/").filter(Boolean);
  if (parts.length < 2 || !isMarketLocale(parts[0]) || !MARKET_ROUTE_ROOTS.has(parts[1])) {
    return null;
  }
  const slug = getActiveStoreSlug();
  if (!slug) return null;
  return `/s/${slug}${path.startsWith("/") ? path : `/${path}`}`;
}

export default function NotFoundPage() {
  const pathname = usePathname();
  const router = useRouter();
  const [storefront, setStorefront] = useState(() => isStorefrontPath(pathname));
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    const fix = strayMarketHref(pathname);
    if (fix) {
      setRecovering(true);
      router.replace(fix);
      return;
    }
    setStorefront(isStorefrontPath(pathname));
  }, [pathname, router]);

  if (recovering) {
    return null;
  }

  if (storefront) {
    return <MarketStatusPage kind="not_found" locale={marketLocale(pathname)} />;
  }

  const locale = resolveLocale(pathname);
  const logoAlt = getLandingContent(locale).header.logoAlt;

  return (
    <PlatformStatusPage kind="not_found" locale={locale} logoAlt={logoAlt} />
  );
}
