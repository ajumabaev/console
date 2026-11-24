"use client";

import { useEffect } from "react";

import "@/app/globals.css";
import { StatusPage } from "@/market/components/status-page";
import { isLocale, type Locale } from "@/market/lib/i18n/locale";

function localeFromWindow(): Locale {
  if (typeof window === "undefined") return "en";
  const parts = window.location.pathname.split("/").filter(Boolean);
  if (parts[0] === "s" && isLocale(parts[2])) return parts[2];
  if (isLocale(parts[0])) return parts[0];
  const lang = document.documentElement.lang;
  return isLocale(lang) ? lang : "en";
}

/** Market vitrina global error — never platform landing chrome. */
export default function MarketGlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const locale = localeFromWindow();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang={locale}>
      <body className="market-root min-h-dvh bg-cream text-ink">
        <StatusPage kind="fatal" locale={locale} onRetry={reset} />
      </body>
    </html>
  );
}