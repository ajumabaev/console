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

/** Next RSC + parallel flight prefetch — disabled on TG phone (WebView OOM / hung navigations). */
export function shouldPrefetchStorefrontRoutes(): boolean {
  if (typeof window === "undefined") return false;
  if (isEmbeddedMobileWebView()) return false;
  const forced = (process.env.NEXT_PUBLIC_STOREFRONT_PREFETCH || "").trim().toLowerCase();
  if (forced === "0" || forced === "false") return false;
  if (forced === "1" || forced === "true") return true;
  return true;
}