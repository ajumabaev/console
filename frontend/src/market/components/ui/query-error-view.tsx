"use client";

import { ClientApiError } from "@/market/lib/api";
import { StatusPage } from "@/market/components/status-page";
import { useClientLocale } from "@/market/lib/use-client-locale";

/** Fatal / rate-limit status for client fetch failures (not endless skeleton). */
export function QueryErrorView({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  const { locale } = useClientLocale();
  const retry = onRetry ?? (() => window.location.reload());

  if (error instanceof ClientApiError && error.code === "RATE_LIMITED") {
    return (
      <StatusPage
        kind="fatal"
        locale={locale}
        onRetry={retry}
        className="min-h-dvh"
      />
    );
  }

  return (
    <StatusPage
      kind="fatal"
      locale={locale}
      onRetry={retry}
      className="min-h-dvh"
    />
  );
}