"use client";

import { useLayoutEffect, useState } from "react";

/** Matches Tailwind `lg` / desktop sidebar rail (`min-width: 1024px`). */
export const DASHBOARD_MOBILE_QUERY = "(max-width: 1023px)";

/** Below Tailwind `sm` — phone-only surfaces (notifications page). */
export const DASHBOARD_PHONE_QUERY = "(max-width: 639px)";

function useMatchMedia(query: string): boolean | null {
  const [matches, setMatches] = useState<boolean | null>(null);

  useLayoutEffect(() => {
    const mq = window.matchMedia(query);
    const sync = () => setMatches(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [query]);

  return matches;
}

/**
 * Compact dashboard UX (action sheets, mobile drawer).
 * `null` until mounted (SSR / first paint) — avoid mobile↔desktop flashes.
 */
export function useDashboardMobile(): boolean | null {
  return useMatchMedia(DASHBOARD_MOBILE_QUERY);
}

/** Phone-only (< sm). From sm up, use desktop popovers for notifications. */
export function useDashboardPhone(): boolean | null {
  return useMatchMedia(DASHBOARD_PHONE_QUERY);
}
