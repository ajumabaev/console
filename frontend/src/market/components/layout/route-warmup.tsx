"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useAuth } from "@/market/components/auth/auth-provider";
import { useStoreSlugOptional } from "@/market/components/store-slug-provider";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { getActiveStoreSlug } from "@/market/lib/store-slug";
import { preferHardStorefrontNavigation } from "@/market/lib/storefront-navigation";
import { warmAppData, warmRouteData } from "@/market/lib/warm-app-data";

const DATA_ROUTES = ["/", "/search", "/cart", "/orders", "/profile", "/catalog"] as const;
const SECONDARY = ["/checkout", "/settings", "/checkout/pickup"] as const;

/**
 * After boot: prefetch primary SPA route JS + warm nearby API payloads (StarPay-style).
 */
export function RouteWarmup() {
  const router = useRouter();
  const { locale } = useClientLocale();
  const { user } = useAuth();
  const storeSlug = useStoreSlugOptional();

  useEffect(() => {
    // TG mobile: avoid drowning the WebView in parallel RSC prefetches.
    if (preferHardStorefrontNavigation()) return;

    const slug = (storeSlug || getActiveStoreSlug() || "").trim().toLowerCase();
    // Never prefetch bare `/{locale}/orders` — that is the StoreBox platform tree (404).
    if (!slug) return;
    const prefix = `/s/${slug}/${locale}`;
    const userId = user?.id ?? null;

    const warmPrimary = () => {
      for (const path of DATA_ROUTES) {
        try {
          router.prefetch(`${prefix}${path === "/" ? "" : path}` || prefix);
        } catch {
          /* ignore */
        }
      }
      void warmAppData(locale, {
        userId,
        onCategories: (slugs) => {
          for (const slug of slugs) {
            try {
              router.prefetch(`${prefix}/catalog/${slug}`);
              warmRouteData(`/catalog/${slug}`, { locale, userId });
            } catch {
              /* ignore */
            }
          }
        },
      });
      for (const href of DATA_ROUTES) {
        warmRouteData(href, { locale, userId });
      }
    };

    const warmSecondary = () => {
      for (const path of SECONDARY) {
        try {
          router.prefetch(`${prefix}${path}`);
        } catch {
          /* ignore */
        }
      }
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
      if (idleId && window.cancelIdleCallback) window.cancelIdleCallback(idleId);
      if (timeoutId) window.clearTimeout(timeoutId);
      window.clearTimeout(secondaryTimer);
    };
  }, [locale, router, storeSlug, user?.id]);

  return null;
}
