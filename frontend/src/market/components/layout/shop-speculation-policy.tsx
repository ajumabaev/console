"use client";

import { useLayoutEffect } from "react";

import { isEmbeddedMobileWebView } from "@/market/lib/mobile-webview";

const RULES_ID = "storebox-speculation-rules";

function injectNoSpeculationRules(): void {
  if (typeof document === "undefined" || !isEmbeddedMobileWebView()) return;
  if (document.getElementById(RULES_ID)) return;

  const script = document.createElement("script");
  script.id = RULES_ID;
  script.type = "speculationrules";
  script.textContent = JSON.stringify({
    prefetch: [],
    prerender: [],
  });
  document.head.appendChild(script);
}

/**
 * Cloudflare Speed Brain / Chromium may speculatively prefetch product links
 * (sec-purpose: prefetch) and cache a 503 refusal — disable in embedded WebViews.
 */
export function ShopSpeculationPolicy() {
  injectNoSpeculationRules();

  useLayoutEffect(() => {
    injectNoSpeculationRules();
    return () => {
      document.getElementById(RULES_ID)?.remove();
    };
  }, []);

  return null;
}