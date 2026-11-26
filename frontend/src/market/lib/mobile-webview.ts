import { isInsideTelegram } from "@/market/lib/telegram-webapp";

export function isMobileUserAgent(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPod|Mobile|webOS|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

/** Telegram Mini App on a phone — lighten prefetch / parallel RSC (Android WebView). */
export function isTelegramMobileWebView(): boolean {
  return isInsideTelegram() && isMobileUserAgent();
}

/**
 * TG Plus / in-app browsers (Android `wv`, iOS WebView) — before initData is ready
 * `isInsideTelegram()` can be false while UA is still an embedded WebView.
 */
export function isEmbeddedMobileWebView(): boolean {
  if (typeof navigator === "undefined") return false;
  if (isInsideTelegram()) return true;
  if (!isMobileUserAgent()) return false;
  const ua = navigator.userAgent;
  if (/\bwv\b|WebView/i.test(ua)) return true;
  if (/Telegram/i.test(ua)) return true;
  return false;
}

function prefetchForcedOff(): boolean {
  const forced = (process.env.NEXT_PUBLIC_STOREFRONT_PREFETCH || "").trim().toLowerCase();
  return forced === "0" || forced === "false";
}

/** Master switch: `NEXT_PUBLIC_STOREFRONT_PREFETCH=0` disables all storefront route prefetch. */
export function isStorefrontPrefetchEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return !prefetchForcedOff();
}

/**
 * Viewport / bulk RSC prefetch (every visible Link, product cards, categories).
 * Disabled in embedded WebViews — parallel flight requests OOM / hang TG Android.
 */
export function shouldPrefetchAllRoutes(): boolean {
  if (typeof window === "undefined") return false;
  if (prefetchForcedOff()) return false;
  return !isEmbeddedMobileWebView();
}

/**
 * The 4 bottom-nav tabs only — allowed everywhere (incl. TG), but callers must
 * prefetch them one at a time (RouteWarmup queue) or on touch intent.
 */
export function shouldPrefetchPrimaryTabs(): boolean {
  if (typeof window === "undefined") return false;
  return !prefetchForcedOff();
}