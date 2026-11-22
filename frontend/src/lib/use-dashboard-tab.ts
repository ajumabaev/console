"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";

function readTabFromLocation<T extends string>(
  allowed: readonly T[],
  fallback: T,
): T {
  if (typeof window === "undefined") return fallback;
  const raw = new URLSearchParams(window.location.search).get("tab");
  if (raw && (allowed as readonly string[]).includes(raw)) return raw as T;
  return fallback;
}

function parseTab<T extends string>(
  value: string | null | undefined,
  allowed: readonly T[],
  fallback: T,
): T {
  if (value && (allowed as readonly string[]).includes(value)) return value as T;
  return fallback;
}

/** Sync in-page dashboard tabs with `?tab=` without Suspense flash. */
export function useDashboardTab<T extends string>(
  allowed: readonly T[],
  fallback: T,
  initialTab?: string | null,
): [T, (next: T) => void] {
  const pathname = usePathname();
  const allowedKey = useMemo(() => allowed.join("\0"), [allowed]);
  const [tab, setTabState] = useState<T>(() =>
    parseTab(initialTab, allowed, fallback),
  );

  useEffect(() => {
    setTabState((current) => {
      if ((allowed as readonly string[]).includes(current)) return current;
      return parseTab(initialTab, allowed, fallback);
    });
  }, [allowedKey, allowed, fallback, initialTab]);

  useEffect(() => {
    const onPopState = () => {
      setTabState(readTabFromLocation(allowed, fallback));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [allowed, allowedKey, fallback]);

  const setTab = useCallback(
    (next: T) => {
      setTabState(next);
      if (typeof window === "undefined") return;
      const params = new URLSearchParams(window.location.search);
      if (next === fallback) params.delete("tab");
      else params.set("tab", next);
      const query = params.toString();
      const url = query ? `${pathname}?${query}` : pathname;
      /* Avoid Next soft-nav remount (table border flash) — URL still shareable. */
      window.history.replaceState(window.history.state, "", url);
    },
    [fallback, pathname],
  );

  return [tab, setTab];
}

export function resolveDashboardTab<T extends string>(
  value: string | string[] | undefined,
  allowed: readonly T[],
  fallback: T,
): T {
  const raw = Array.isArray(value) ? value[0] : value;
  return parseTab(raw, allowed, fallback);
}
