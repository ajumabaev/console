"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { trackPageView, startAnalyticsHeartbeat } from "@/market/lib/analytics";

/** SPA page views + online heartbeat (first-party; Cloudflare is the edge CDN). */
export function AnalyticsRouteTracker() {
  const pathname = usePathname();

  useEffect(() => startAnalyticsHeartbeat(), []);

  useEffect(() => {
    if (!pathname) return;
    trackPageView(pathname);
  }, [pathname]);

  return null;
}
