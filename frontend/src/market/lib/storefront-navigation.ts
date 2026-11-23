import { isInsideTelegram } from "@/market/lib/telegram-webapp";

function isMobileUserAgent(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPod|Mobile|webOS|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

/**
 * Mobile Telegram WebView often fails Next.js soft-nav (RSC flight) with a native
 * «Failed to load …» screen. Full document navigation is slower but reliable.
 */
export function preferHardStorefrontNavigation(): boolean {
  return isInsideTelegram() && isMobileUserAgent();
}

export function hardNavigateTo(path: string): void {
  if (typeof window === "undefined") return;
  const next = path.startsWith("/") ? path : `/${path}`;
  if (window.location.pathname === next.split("?")[0]) return;
  window.location.assign(next);
}