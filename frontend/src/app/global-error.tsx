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
  const locale = DEFAULT_LOCALE;
  const logoAlt = getLandingContent(locale).header.logoAlt;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang={locale}>
      <body className="min-h-dvh bg-canvas text-ink">
        <StatusPage
          kind="fatal"
          locale={locale}
          logoAlt={logoAlt}
          onRetry={reset}
        />
      </body>
    </html>
  );
}
