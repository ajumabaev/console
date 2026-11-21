"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

import { StatusPage } from "@/components/status/status-page";
import { getLandingContent } from "@/content/landing";
import {
  DEFAULT_LOCALE,
  getLocaleFromPathname,
  isLocale,
} from "@/lib/locale";
import type { Locale } from "@/types/landing";

function resolveLocale(pathname: string): Locale {
  const fromPath = getLocaleFromPathname(pathname);
  if (fromPath) return fromPath;
  if (typeof document !== "undefined") {
    const htmlLang = document.documentElement.lang;
    if (isLocale(htmlLang)) return htmlLang;
  }
  return DEFAULT_LOCALE;
}

export function NetworkGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  // Public storefront (`/s/…`) owns its own market NetworkGuard + StatusPage.
  if (pathname === "/s" || pathname.startsWith("/s/")) {
    return <>{children}</>;
  }

  const locale = resolveLocale(pathname);
  const logoAlt = getLandingContent(locale).header.logoAlt;
  const [offline, setOffline] = useState(false);

  const refresh = useCallback(() => {
    setOffline(typeof navigator !== "undefined" && !navigator.onLine);
  }, []);

  useEffect(() => {
    refresh();
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [refresh]);

  if (offline) {
    return (
      <StatusPage
        kind="offline"
        locale={locale}
        logoAlt={logoAlt}
        onRetry={() => {
          refresh();
          if (navigator.onLine) {
            // Overlay only — soft recover without a full reload when possible.
            setOffline(false);
          }
        }}
      />
    );
  }

  return <>{children}</>;
}
