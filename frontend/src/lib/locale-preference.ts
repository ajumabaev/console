import { LOCALE_COOKIE, isLocale } from "@/lib/locale";
import type { Locale } from "@/types/landing";

const STORAGE_KEY = "storebox-locale";

/** Read sticky locale: localStorage, then cookie. */
export function readStoredLocale(): Locale | null {
  if (typeof window === "undefined") return null;

  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (isLocale(stored)) return stored;

  const match = document.cookie.match(
    new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]*)`),
  );
  const value = match ? decodeURIComponent(match[1] || "") : "";
  return isLocale(value) ? value : null;
}

/** Persist explicit user choice (switcher). Survives Accept-Language on next visit. */
export function writeStoredLocale(next: Locale): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, next);
  document.documentElement.lang = next;
  document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
}
