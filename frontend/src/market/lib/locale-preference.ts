import type { Locale } from "@/market/lib/i18n";
import { getLocaleFromPathname, isKnownLanguage, LOCALE_COOKIE } from "@/market/lib/i18n/locale";
import { migrateLocaleCookie, migrateStorageValue } from "@/market/lib/storage-migrate";

const STORAGE_KEY = "storebox-locale";

let currentLocale: Locale = "en";

export function getCurrentLocale(): Locale {
  return currentLocale;
}

export function setCurrentLocale(next: Locale): void {
  currentLocale = next;
}

function readCookieLocale(): Locale | null {
  if (typeof document === "undefined") return null;
  const value = migrateLocaleCookie(LOCALE_COOKIE) || "";
  return isKnownLanguage(value) ? value : null;
}

/** Persisted locale: localStorage, else cookie (boot/proxy sticky). */
export function readStoredLocale(): Locale | null {
  if (typeof window === "undefined") return null;
  const stored = migrateStorageValue(window.localStorage, STORAGE_KEY, "-locale");
  if (isKnownLanguage(stored)) return stored;
  return readCookieLocale();
}

export function writeStoredLocale(next: Locale): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, next);
  setCurrentLocale(next);
  document.documentElement.lang = next;
  document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
}

export function detectBrowserLocale(): Locale {
  if (typeof navigator === "undefined") return "en";
  const candidates = [navigator.language, ...(navigator.languages || [])];
  for (const tag of candidates) {
    const base = tag.split("-")[0]?.toLowerCase();
    if (isKnownLanguage(base)) return base;
  }
  return "en";
}

export function detectClientLocale(): Locale {
  if (typeof window === "undefined") return "en";
  return readStoredLocale() ?? detectBrowserLocale();
}

/**
 * Locale for first paint — same priority as the inline boot script:
 * LS → cookie → Telegram → browser → URL → en.
 * Once persisted, callers must not auto-overwrite (Settings / setLocale only).
 */
export function resolveBootLocale(pathname?: string): Locale {
  if (typeof window === "undefined") {
    const fromUrl = pathname ? getLocaleFromPathname(pathname) : null;
    return fromUrl ?? "en";
  }

  const persisted = readStoredLocale();
  if (persisted) {
    setCurrentLocale(persisted);
    return persisted;
  }

  const tg = window.Telegram?.WebApp?.initDataUnsafe?.user?.language_code?.slice(0, 2);
  if (isKnownLanguage(tg)) {
    setCurrentLocale(tg);
    return tg;
  }

  if (typeof navigator !== "undefined") {
    const candidates = [navigator.language, ...(navigator.languages || [])];
    for (const tag of candidates) {
      const base = tag.split("-")[0]?.toLowerCase();
      if (isKnownLanguage(base)) {
        setCurrentLocale(base);
        return base;
      }
    }
  }

  const path = pathname ?? window.location.pathname;
  const fromUrl = getLocaleFromPathname(path);
  if (fromUrl) {
    setCurrentLocale(fromUrl);
    return fromUrl;
  }

  setCurrentLocale("en");
  return "en";
}

export function applyClientLocale(next: Locale): void {
  setCurrentLocale(next);
  // <html lang> is synced in LocaleProvider useEffect — avoid mutating during hydration.
}
