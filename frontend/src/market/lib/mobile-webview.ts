import { isInsideTelegram } from "@/market/lib/telegram-webapp";

export function isMobileUserAgent(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPod|Mobile|webOS|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

/** Telegram Mini App on a phone — lighten prefetch / parallel RSC (Android WebView). */
export function isTelegramMobileWebView(): boolean {
  return isInsideTelegram() && isMobileUserAgent();
}

/** Next RSC + parallel flight prefetch — disabled on TG phone (WebView OOM / hung navigations). */
export function shouldPrefetchStorefrontRoutes(): boolean {
  if (typeof window === "undefined") return true;
  if (isTelegramMobileWebView()) return false;
  const forced = (process.env.NEXT_PUBLIC_STOREFRONT_PREFETCH || "").trim().toLowerCase();
  if (forced === "0" || forced === "false") return false;
  if (forced === "1" || forced === "true") return true;
  return true;
}