"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { StatusPage } from "@/components/status/status-page";
import { getLandingContent } from "@/content/landing";
import { DEFAULT_LOCALE, getLocaleFromPathname, isLocale } from "@/lib/locale";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();
  useEffect(() => {
    console.error(error);
  }, [error]);
  const fromPath = pathname ? getLocaleFromPathname(pathname) : null;
  const locale =
    fromPath ??
    (typeof document !== "undefined" && isLocale(document.documentElement.lang)
      ? document.documentElement.lang
      : DEFAULT_LOCALE);
  return (
    <StatusPage
      kind="fatal"
      locale={locale}
      logoAlt={getLandingContent(locale).header.logoAlt}
      onRetry={reset}
    />
  );
}
