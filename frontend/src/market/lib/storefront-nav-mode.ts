import { isTelegramMobileWebView } from "@/market/lib/mobile-webview";

export type StorefrontNavMode = "next" | "tab-shell";

/** Client-only: TG mobile tab-shell avoids Next navigation on bottom tabs (WebView full reload). */
export function resolveStorefrontNavMode(): StorefrontNavMode {
  if (typeof window === "undefined") return "next";
  const forced = (process.env.NEXT_PUBLIC_STOREFRONT_TAB_SHELL || "").trim();
  if (forced === "1" || forced.toLowerCase() === "true") return "tab-shell";
  if (forced === "0" || forced.toLowerCase() === "false") return "next";
  return isTelegramMobileWebView() ? "tab-shell" : "next";
}