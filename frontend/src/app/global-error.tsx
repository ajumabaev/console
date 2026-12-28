"use client";

import { useEffect } from "react";

import { StatusPage } from "@/components/status/status-page";
import { getLandingContent } from "@/content/landing";
import { DEFAULT_LOCALE } from "@/lib/locale";

import "./globals.css";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const logoAlt = getLandingContent(DEFAULT_LOCALE).header.logoAlt;
  return (
    <html lang={DEFAULT_LOCALE}>
      <body className="min-h-dvh bg-canvas text-ink">
        <StatusPage
          kind="fatal"
          locale={DEFAULT_LOCALE}
          logoAlt={logoAlt}
          onRetry={reset}
        />
      </body>
    </html>
  );
}
