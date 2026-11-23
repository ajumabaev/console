import {
  getActiveStoreSlug,
  storeSlugFromPathname,
  storefrontHref,
} from "@/market/lib/store-slug";

export type Locale = "en" | "ru" | "uz";

export type AppLanguageId = Locale;

export const APP_LANGUAGES: readonly { id: Locale; label: string }[] = [
  { id: "en", label: "English" },
  { id: "ru", label: "Русский" },
  { id: "uz", label: "O‘zbekcha" },
] as const;

export const LOCALES: readonly Locale[] = APP_LANGUAGES.map((language) => language.id);

export const DEFAULT_LOCALE: Locale = APP_LANGUAGES[0].id;

export const LOCALE_COOKIE = "storebox-locale";

export function isKnownLanguage(value: string | null | undefined): value is Locale {
  return value === "en" || value === "ru" || value === "uz";
}

export function getLanguageLabel(id: Locale): string {
  return APP_LANGUAGES.find((l) => l.id === id)?.label ?? id;
}

export function isLocale(value: string | null | undefined): value is Locale {
  return isKnownLanguage(value);
}

function pathSegments(pathname: string): string[] {
  return pathname.split("/").filter(Boolean);
}

export function getLocaleFromPathname(pathname: string): Locale | null {
  const parts = pathSegments(pathname);
  if (parts[0] === "s" && parts[1]) {
    return isLocale(parts[2]) ? parts[2] : null;
  }
  return isLocale(parts[0]) ? parts[0] : null;
}

/**
 * Strip `/s/{slug}` and `/{locale}` prefixes → app path (`/`, `/cart`, …).
 */
export function stripLocale(pathname: string): string {
  const parts = pathSegments(pathname);
  if (parts[0] === "s" && parts[1]) {
    if (isLocale(parts[2])) {
      const rest = parts.slice(3).join("/");
      return rest ? `/${rest}` : "/";
    }
    const rest = parts.slice(2).join("/");
    return rest ? `/${rest}` : "/";
  }
  const locale = getLocaleFromPathname(pathname);
  if (!locale) return pathname || "/";
  const rest = pathname.slice(locale.length + 1);
  return rest === "" ? "/" : rest;
}

function resolveStoreSlug(pathHint?: string, slugHint?: string | null): string | null {
  const hinted = (slugHint || "").trim().toLowerCase();
  if (hinted) return hinted;

  if (typeof window !== "undefined") {
    const fromLocation = storeSlugFromPathname(window.location.pathname);
    if (fromLocation) return fromLocation;
  }

  const active = getActiveStoreSlug();
  if (active) return active;

  return pathHint ? storeSlugFromPathname(pathHint) : null;
}

export function localizePath(
  path: string,
  locale: Locale,
  storeSlug?: string | null,
): string {
  if (!path.startsWith("/")) return path;
  if (path.startsWith("/api/") || path === "/api") return path;

  const existingSlug = storeSlugFromPathname(path);
  if (existingSlug && getLocaleFromPathname(path)) {
    return path;
  }

  const bare = existingSlug || getLocaleFromPathname(path) ? stripLocale(path) : path;
  const slug = existingSlug || resolveStoreSlug(path, storeSlug);

  if (slug) {
    return storefrontHref(slug, locale, bare);
  }

  if (getLocaleFromPathname(path)) return path;
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

export function swapLocale(pathname: string, locale: Locale): string {
  const slug = storeSlugFromPathname(pathname) || resolveStoreSlug(pathname);
  const bare = stripLocale(pathname);
  if (slug) {
    return storefrontHref(slug, locale, bare);
  }
  return localizePath(bare, locale);
}
