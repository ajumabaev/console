"use client";

import { usePathname } from "next/navigation";

import { StatusPage } from "@/market/components/status-page";
import { isLocale, type Locale } from "@/market/lib/i18n/locale";

function localeFromPath(pathname: string | null): Locale {
  const parts = (pathname || "").split("/").filter(Boolean);
  // /s/{slug}/{lang}/…
  if (parts[0] === "s" && isLocale(parts[2])) return parts[2];
  if (isLocale(parts[0])) return parts[0];
  return "en";
}

/** Catch notFound() above the shop group so we never fall through to StoreBox platform 404. */
export default function StoreLangNotFoundPage() {
  const pathname = usePathname();
  return <StatusPage kind="not_found" locale={localeFromPath(pathname)} />;
}
