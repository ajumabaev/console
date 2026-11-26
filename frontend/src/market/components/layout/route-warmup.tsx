"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useAuth } from "@/market/components/auth/auth-provider";
import { useStoreSlugOptional } from "@/market/components/store-slug-provider";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { getActiveStoreSlug } from "@/market/lib/store-slug";
import { isEmbeddedMobileWebView, shouldPrefetchAllRoutes } from "@/market/lib/mobile-webview";
import { schedulePrefetch } from "@/market/lib/prefetch-scheduler";
import { warmAppData, warmRouteData } from "@/market/lib/warm-app-data";

const DATA_ROUTES = ["/", "/search", "/cart", "/orders", "/profile", "/catalog"] as const;
const SECONDARY = ["/checkout", "/settings", "/checkout/pickup"] as const;
/** Bottom-nav tabs — the only RSC prefetch allowed inside TG WebView. */
const MOBILE_TG_PRIMARY = ["/", "/search", "/cart", "/orders"] as const;
const TABS_BROWSER = ["/", "/search", "/cart", "/orders", "/profile"] as const;
const TOP_CATEGORIES = 4;

/**
 * After boot: queue route RSC prefetch (tabs → top categories → checkout) through the shared
 * scheduler and warm nearby API payloads. Store routes are ISR, so one auto prefetch carries
 * the whole page. The scheduler serialises flights in embedded WebViews.
 */
export function RouteWarmup() {
  const router = useRouter();
  const { locale } = useClientLocale();
  const { user } = useAuth();
  const storeSlug = useStoreSlugOptional();

  useEffect(() => {
    const slug = (storeSlug || getActiveStoreSlug() || "").trim().toLowerCase();
    // Never prefetch bare `/{locale}/orders` — that is the StoreBox platform tree (404).
    if (!slug) return;
    const prefix = `/s/${slug}/${locale}`;
    const userId = user?.id ?? null;
    const tgMobile = isEmbeddedMobileWebView();
    const bulkPrefetch = shouldPrefetchAllRoutes();
    const primaryRoutes = tgMobile ? MOBILE_TG_PRIMARY : DATA_ROUTES;
    const hrefFor = (path: string) => `${prefix}${path === "/" ? "" : path}`;
    let cancelled = false;

    /** Everything goes through the shared scheduler: idle start, concurrency 1 in WebView. */
    const queueRoute = (href: string, priority: "tab" | "category") => {
      if (cancelled) return;
      schedulePrefetch(href, () => router.prefetch(href), priority);
    };

    const warmPrimary = () => {
      if (cancelled) return;
      const current = window.location.pathname.replace(/\/$/, "");
      const tabs = bulkPrefetch ? TABS_BROWSER : MOBILE_TG_PRIMARY;
      for (const path of tabs) {
        const href = hrefFor(path);
        if (href !== current) queueRoute(href, "tab");
      }
      void warmAppData(locale, {
        userId,
        light: tgMobile,
        onCategories: (slugs) => {
          // Top categories only (scheduler drops these inside embedded WebViews).
          for (const slug of slugs.slice(0, TOP_CATEGORIES)) {
            queueRoute(`${prefix}/catalog/${slug}`, "category");
            if (bulkPrefetch) warmRouteData(`/catalog/${slug}`, { locale, userId });
          }
        },
      });
      for (const href of primaryRoutes) {
        warmRouteData(href, { locale, userId });
      }
    };

    const warmSecondary = () => {
      if (cancelled || !bulkPrefetch) return;
      for (const path of SECONDARY) queueRoute(`${prefix}${path}`, "category");
    };

    let idleId = 0;
    let timeoutId = 0;
    const ric = window.requestIdleCallback?.bind(window);
    if (ric) {
      idleId = ric(warmPrimary, { timeout: 1500 });
    } else {
      timeoutId = window.setTimeout(warmPrimary, 300);
    }
    const secondaryTimer = window.setTimeout(warmSecondary, 3500);

    return () => {
      cancelled = true;
      if (idleId && window.cancelIdleCallback) window.cancelIdleCallback(idleId);
      if (timeoutId) window.clearTimeout(timeoutId);
      window.clearTimeout(secondaryTimer);
    };
  }, [locale, router, storeSlug, user?.id]);

  return null;
}