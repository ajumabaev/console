import {
  DEFAULT_LOCALE,
  getLocaleFromPathname,
  localizePath,
  type Locale,
} from "@/market/lib/i18n/locale";
import { getTelegramWebApp } from "@/market/lib/telegram-webapp";

function isMobileUserAgent(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPod|Mobile|webOS|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

function isStorefrontPath(): boolean {
  if (typeof window === "undefined") return false;
  return (window.location.pathname || "").startsWith("/s/");
}

/**
 * Mobile storefront: Next.js soft-nav (RSC) often dies in Telegram WebView
 * («Failed to load …») + black flash from platform dark theme. Use full loads.
 */
export function preferHardStorefrontNavigation(): boolean {
  return isStorefrontPath() && isMobileUserAgent();
}

function resolvedLocale(): Locale {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  return getLocaleFromPathname(window.location.pathname) || DEFAULT_LOCALE;
}

export function normalizeStorefrontHref(path: string): string {
  if (!path.startsWith("/")) return path;
  if (path.startsWith("/s/")) return path;
  if (path.startsWith("/api/") || path === "/api") return path;
  return localizePath(path, resolvedLocale());
}

export function paintLightDocument(): void {
  if (typeof document === "undefined") return;
  try {
    const h = document.documentElement;
    const b = document.body;
    h.classList.remove("dark");
    h.style.backgroundColor = "#ffffff";
    h.style.colorScheme = "light";
    h.dataset.theme = "light";
    if (b) b.style.backgroundColor = "#ffffff";
    const tg = getTelegramWebApp();
    try {
      tg?.setHeaderColor?.("#ffffff");
      tg?.setBackgroundColor?.("#ffffff");
      tg?.setBottomBarColor?.("#ffffff");
    } catch {
      /* ignore */
    }
  } catch {
    /* ignore */
  }
}

export function hardNavigateTo(path: string): void {
  if (typeof window === "undefined") return;
  const abs = normalizeStorefrontHref(path);
  const targetPath = abs.split(/[?#]/)[0] || "";
  if (window.location.pathname === targetPath) return;
  paintLightDocument();
  window.location.assign(abs);
}