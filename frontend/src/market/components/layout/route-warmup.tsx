"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useAuth } from "@/market/components/auth/auth-provider";
import { useStoreSlugOptional } from "@/market/components/store-slug-provider";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { getActiveStoreSlug } from "@/market/lib/store-slug";
import {
  isEmbeddedMobileWebView,
  shouldPrefetchAllRoutes,
  shouldPrefetchPrimaryTabs,
} from "@/market/lib/mobile-webview";
import { warmAppData, warmRouteData } from "@/market/lib/warm-app-data";

const DATA_ROUTES = ["/", "/search", "/cart", "/orders", "/profile", "/catalog"] as const;
const SECONDARY = ["/checkout", "/settings", "/checkout/pickup"] as const;
/** Bottom-nav tabs — the only RSC prefetch allowed inside TG WebView. */
const MOBILE_TG_PRIMARY = ["/", "/search", "/cart", "/orders"] as const;
/** One flight at a time in TG — parallel RSC prefetch OOMs Android WebView. */
const TG_TAB_PREFETCH_GAP_MS = 900;

/**
 * After boot: prefetch primary route RSC + warm nearby API payloads (StarPay-style).
 * Browser: all primary routes in parallel. TG WebView: the 4 tabs, sequentially.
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
    let queueTimer = 0;

    const prefetchSafe = (href: string) => {
      try {
        router.prefetch(href);
      } catch {
        /* ignore */
      }
    };

    const prefetchTabsSequentially = () => {
      const current = window.location.pathname.replace(/\/$/, "");
      const queue = MOBILE_TG_PRIMARY.map(hrefFor).filter((href) => href !== current);
      const step = () => {
        if (cancelled) return;
        const next = queue.shift();
        if (!next) return;
        prefetchSafe(next);
        queueTimer = window.setTimeout(step, TG_TAB_PREFETCH_GAP_MS);
      };
      step();
    };

    const warmPrimary = () => {
      if (bulkPrefetch) {
        for (const path of primaryRoutes) prefetchSafe(hrefFor(path));
      } else if (shouldPrefetchPrimaryTabs()) {
        prefetchTabsSequentially();
      }
      void warmAppData(locale, {
        userId,
        light: tgMobile,
        onCategories: bulkPrefetch
          ? (slugs) => {
              for (const slug of slugs) {
                prefetchSafe(`${prefix}/catalog/${slug}`);
                warmRouteData(`/catalog/${slug}`, { locale, userId });
              }
            }
          : undefined,
      });
      for (const href of primaryRoutes) {
        warmRouteData(href, { locale, userId });
      }
    };

    const warmSecondary = () => {
      if (!bulkPrefetch) return;
      for (const path of SECONDARY) prefetchSafe(`${prefix}${path}`);
    };

    let idleId = 0;
    let timeoutId = 0;
    const ric = window.requestIdleCallback?.bind(window);
    if (ric) {
      idleId = ric(warmPrimary, { timeout: 2500 });
    } else {
      timeoutId = window.setTimeout(warmPrimary, 400);
    }
    const secondaryTimer = window.setTimeout(warmSecondary, 3500);

    return () => {
      cancelled = true;
      if (idleId && window.cancelIdleCallback) window.cancelIdleCallback(idleId);
      if (timeoutId) window.clearTimeout(timeoutId);
      if (queueTimer) window.clearTimeout(queueTimer);
      window.clearTimeout(secondaryTimer);
    };
  }, [locale, router, storeSlug, user?.id]);

  return null;
}