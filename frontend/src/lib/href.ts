import { localizePath } from "@/lib/locale";
import type { Locale } from "@/types/landing";

/** Localize app paths; leave hashes and absolute URLs untouched. */
export function resolveHref(href: string, locale: Locale): string {
  if (!href || href.startsWith("#") || href.startsWith("http://") || href.startsWith("https://")) {
    return href;
  }
  return localizePath(href, locale);
}
