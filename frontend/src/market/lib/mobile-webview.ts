import { isInsideTelegram } from "@/market/lib/telegram-webapp";

export function isMobileUserAgent(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPod|Mobile|webOS|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

/** Telegram Mini App on a phone — lighten prefetch / parallel RSC (Android WebView). */
export function isTelegramMobileWebView(): boolean {
  return isInsideTelegram() && isMobileUserAgent();
}