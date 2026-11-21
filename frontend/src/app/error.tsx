"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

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

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();
  const [storefront, setStorefront] = useState(() => isStorefrontPath(pathname));

  useEffect(() => {
    console.error(error);
  }, [error]);

  useEffect(() => {
    setStorefront(isStorefrontPath(pathname));
  }, [pathname]);

  if (storefront) {
    return (
      <MarketStatusPage
        kind="fatal"
        locale={marketLocale(pathname)}
        onRetry={reset}
      />
    );
  }

  const locale = resolveLocale(pathname);
  const logoAlt = getLandingContent(locale).header.logoAlt;

  return (
    <PlatformStatusPage
      kind="fatal"
      locale={locale}
      logoAlt={logoAlt}
      onRetry={reset}
    />
  );
}
