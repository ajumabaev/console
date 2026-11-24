import { isTelegramMobileWebView } from "@/market/lib/mobile-webview";

export type StorefrontNavMode = "next" | "tab-shell";

const NAV_MODE_COOKIE = "storebox-storefront-nav";

function readNavCookie(): StorefrontNavMode | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${NAV_MODE_COOKIE}=`));
  if (!match) return null;
  const value = match.slice(NAV_MODE_COOKIE.length + 1);
  if (value === "tab-shell" || value === "next") return value;
  return null;
}

export function persistStorefrontNavMode(mode: StorefrontNavMode): void {
  if (typeof document === "undefined") return;
  document.cookie = `${NAV_MODE_COOKIE}=${mode}; path=/; max-age=31536000; SameSite=Lax`;
}

/** Client-only: TG mobile tab-shell avoids Next navigation on bottom tabs (WebView full reload). */
export function resolveStorefrontNavMode(): StorefrontNavMode {
  if (typeof window === "undefined") return "next";
  const forced = (process.env.NEXT_PUBLIC_STOREFRONT_TAB_SHELL || "").trim();
  if (forced === "1" || forced.toLowerCase() === "true") return "tab-shell";
  if (forced === "0" || forced.toLowerCase() === "false") return "next";
  const mode = isTelegramMobileWebView() ? "tab-shell" : "next";
  const cookie = readNavCookie();
  if (cookie === mode) return mode;
  persistStorefrontNavMode(mode);
  return mode;
}