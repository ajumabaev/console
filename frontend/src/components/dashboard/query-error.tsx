"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

import { resolveDashboardQueryError } from "@/lib/dashboard-query-error";
import {
  DEFAULT_LOCALE,
  getLocaleFromPathname,
} from "@/lib/locale";

type QueryErrorProps = {
  error?: unknown;
  /** Kept for call-site compatibility; unused (routing replaces retry box). */
  onRetry?: () => void;
  message?: string;
  retryLabel?: string;
};

/**
 * No inline error box — routes to plan modal / status pages after a
 * rate-limited health check.
 */
export function QueryError({ error }: QueryErrorProps) {
  const pathname = usePathname();
  const locale = getLocaleFromPathname(pathname) ?? DEFAULT_LOCALE;
  const handled = useRef<unknown>(null);

  useEffect(() => {
    if (!error || handled.current === error) return;
    handled.current = error;
    void resolveDashboardQueryError(error, locale);
  }, [error, locale]);

  return null;
}
