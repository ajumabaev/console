"use client";

import { useEffect, useState } from "react";

import { StatusPage as MarketStatusPage } from "@/market/components/status-page";
import { StatusPage as PlatformStatusPage } from "@/components/status/status-page";
import { getLandingContent } from "@/content/landing";
import { DEFAULT_LOCALE, isLocale } from "@/lib/locale";

import "./globals.css";

function isStorefrontPathname(pathname: string): boolean {
  return pathname === "/s" || pathname.startsWith("/s/");
}

function marketLocaleFromPath(pathname: string): "en" | "ru" | "uz" {
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] === "s" && isLocale(parts[2])) return parts[2];
  return "en";
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [storefront, setStorefront] = useState(false);
  const [marketLocale, setMarketLocale] = useState<"en" | "ru" | "uz">("en");

  useEffect(() => {
    console.error(error);
  }, [error]);

  useEffect(() => {
    const path = typeof window !== "undefined" ? window.location.pathname : "";
    setStorefront(isStorefrontPathname(path));
    setMarketLocale(marketLocaleFromPath(path));
  }, []);

  if (storefront) {
    return (
      <html lang={marketLocale}>
        <body className="market-root min-h-dvh bg-cream text-ink">
          <MarketStatusPage kind="fatal" locale={marketLocale} onRetry={reset} />
        </body>
      </html>
    );
  }

  const locale = DEFAULT_LOCALE;
  const logoAlt = getLandingContent(locale).header.logoAlt;

  return (
    <html lang={locale}>
      <body className="min-h-dvh bg-canvas text-ink">
        <PlatformStatusPage
          kind="fatal"
          locale={locale}
          logoAlt={logoAlt}
          onRetry={reset}
        />
      </body>
    </html>
  );
}
