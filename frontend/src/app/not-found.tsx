"use client";

import { usePathname } from "next/navigation";

import { StatusPage } from "@/components/status/status-page";
import { getLandingContent } from "@/content/landing";
import { DEFAULT_LOCALE, getLocaleFromPathname, isLocale } from "@/lib/locale";

export default function NotFoundPage() {
  const pathname = usePathname();
  const fromPath = pathname ? getLocaleFromPathname(pathname) : null;
  const locale =
    fromPath ??
    (typeof document !== "undefined" && isLocale(document.documentElement.lang)
      ? document.documentElement.lang
      : DEFAULT_LOCALE);
  return (
    <StatusPage
      kind="not_found"
      locale={locale}
      logoAlt={getLandingContent(locale).header.logoAlt}
    />
  );
}
