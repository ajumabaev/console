import { LOCALES } from "@/market/lib/i18n/locale";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1"
).replace(/\/$/, "");

export const SITE_NAME = "StoreBox";

export const DEFAULT_TITLE = "StoreBox";
export const DEFAULT_DESCRIPTION =
  "Telegram store platform — browse, order, and pay inside Telegram Mini Apps.";

export function languageAlternates(path: string): Record<string, string> {
  const suffix = path === "/" ? "" : path;
  const alternates: Record<string, string> = {};
  for (const locale of LOCALES) {
    alternates[locale] = `${SITE_URL}/${locale}${suffix}`;
  }
  alternates["x-default"] = `${SITE_URL}/${LOCALES[0]}${suffix}`;
  return alternates;
}

export const INDEXABLE_PATHS = ["/", "/catalog"] as const;
export const LEGAL_PATHS = ["/faq", "/terms", "/privacy", "/cookies", "/about", "/contact"] as const;
