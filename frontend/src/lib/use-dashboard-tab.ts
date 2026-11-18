"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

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
  const router = useRouter();
  const pathname = usePathname();
  const [tab, setTabState] = useState<T>(() =>
    parseTab(initialTab, allowed, fallback),
  );

  useEffect(() => {
    setTabState(parseTab(initialTab, allowed, fallback));
  }, [allowed, fallback, initialTab]);

  useEffect(() => {
    const onPopState = () => {
      setTabState(readTabFromLocation(allowed, fallback));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [allowed, fallback]);

  const setTab = useCallback(
    (next: T) => {
      setTabState(next);
      const params = new URLSearchParams(
        typeof window !== "undefined" ? window.location.search : "",
      );
      if (next === fallback) params.delete("tab");
      else params.set("tab", next);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [fallback, pathname, router],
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
