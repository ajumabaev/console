"use client";

import { useEffect } from "react";

import {
  hardNavigateTo,
  preferHardStorefrontNavigation,
} from "@/market/lib/storefront-navigation";

/**
 * Capture internal storefront clicks before Next.js Link soft-nav runs (TG mobile).
 */
export function StorefrontNavigationGuard() {
  useEffect(() => {
    if (!preferHardStorefrontNavigation()) return;

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      ) {
        return;
      }

      const target = event.target as Element | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;

      const root = anchor.closest(".market-root");
      if (!root) return;

      if (anchor.target === "_blank" || anchor.hasAttribute("download")) return;

      const raw = anchor.getAttribute("href") || "";
      if (!raw.startsWith("/") || raw.startsWith("//")) return;
      if (raw.startsWith("/api")) return;

      const pathOnly = raw.split(/[?#]/)[0] || "";
      if (!pathOnly || pathOnly === window.location.pathname) return;

      event.preventDefault();
      event.stopPropagation();
      hardNavigateTo(raw);
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}