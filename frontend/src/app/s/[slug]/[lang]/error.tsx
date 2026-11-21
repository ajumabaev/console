"use client";

import { useEffect } from "react";

import { StatusPage } from "@/market/components/status-page";
import { useClientLocale } from "@/market/lib/use-client-locale";

/** Market-only error boundary — never bubble to StoreBox platform status pages. */
export default function MarketErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { locale, ready } = useClientLocale();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return <StatusPage kind="fatal" locale={ready ? locale : "en"} onRetry={reset} />;
}
