"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { StatusPage } from "@/components/status/status-page";
import { getLandingContent } from "@/content/landing";
import {
  DEFAULT_LOCALE,
  getLocaleFromPathname,
  isLocale,
} from "@/lib/locale";
import type { Locale } from "@/types/landing";

function resolveLocale(pathname: string | null): Locale {
  const fromPath = pathname ? getLocaleFromPathname(pathname) : null;
  if (fromPath) return fromPath;
  if (typeof document !== "undefined" && isLocale(document.documentElement.lang)) {
    return document.documentElement.lang;
  }
  return DEFAULT_LOCALE;
}

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();
  const locale = resolveLocale(pathname);
  const logoAlt = getLandingContent(locale).header.logoAlt;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusPage
      kind="fatal"
      locale={locale}
      logoAlt={logoAlt}
      onRetry={reset}
    />
  );
}
