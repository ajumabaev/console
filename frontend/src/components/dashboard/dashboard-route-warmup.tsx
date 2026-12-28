"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { useLocalizedRouter } from "@/components/ui/localized-link";
import {
  DASHBOARD_PRIMARY_ROUTES,
  DASHBOARD_SECONDARY_ROUTES,
  warmDashboardApp,
  warmDashboardNeighbors,
  warmDashboardSecondary,
} from "@/lib/warm-dashboard-data";

type DashboardRouteWarmupProps = {
  /** False while plan/market gate blocks store APIs. */
  enabled?: boolean;
};

/**
 * After dashboard mount: Next.js route prefetch + API warm layers
 * (NikoVella RouteWarmup pattern) for instant soft-nav.
 */
export function DashboardRouteWarmup({
  enabled = true,
}: DashboardRouteWarmupProps) {
  const router = useLocalizedRouter();
  const pathname = usePathname() || "/";

  useEffect(() => {
    const prefetchPath = (bare: string) => {
      try {
        router.prefetch(bare);
      } catch {
        /* ignore */
      }
    };

    // Same routes as before. Waves, so they don't land on top of this page's chunks.
    const prefetchTimers = DASHBOARD_PRIMARY_ROUTES.map((path, index) =>
      window.setTimeout(() => prefetchPath(path), 800 + index * 350),
    );
    if (enabled) {
      for (const [index, path] of DASHBOARD_SECONDARY_ROUTES.entries()) {
        prefetchTimers.push(
          window.setTimeout(() => prefetchPath(path), 3500 + index * 350),
        );
      }
    }

    if (!enabled) {
      return () => {
        for (const id of prefetchTimers) window.clearTimeout(id);
      };
    }

    const warmPrimary = () => {
      warmDashboardApp();
      warmDashboardNeighbors(pathname);
    };

    const warmSecondary = () => {
      warmDashboardSecondary();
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
      for (const id of prefetchTimers) window.clearTimeout(id);
      if (idleId && window.cancelIdleCallback) {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId) window.clearTimeout(timeoutId);
      window.clearTimeout(secondaryTimer);
    };
  }, [pathname, router, enabled]);

  useEffect(() => {
    if (!enabled) return;
    warmDashboardNeighbors(pathname);
  }, [pathname, enabled]);

  return null;
}
