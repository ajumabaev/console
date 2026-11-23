"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

import { Button } from "@/components/ui/button";
import { apiErrorMessage } from "@/lib/api-error-message";
import { resolveDashboardQueryError } from "@/lib/dashboard-query-error";
import { getDashboardCopy } from "@/content/dashboard/messages";
import {
  DEFAULT_LOCALE,
  getLocaleFromPathname,
} from "@/lib/locale";

type QueryErrorProps = {
  error?: unknown;
  onRetry?: () => void;
  message?: string;
  retryLabel?: string;
};

export function QueryError({
  error,
  onRetry,
  message,
  retryLabel,
}: QueryErrorProps) {
  const pathname = usePathname();
  const locale = getLocaleFromPathname(pathname) ?? DEFAULT_LOCALE;
  const errorsCopy = getDashboardCopy(locale).errors;
  const handled = useRef<unknown>(null);
  const [inline, setInline] = useState(false);

  useEffect(() => {
    if (!error || handled.current === error) return;
    handled.current = error;
    setInline(false);
    void resolveDashboardQueryError(error, locale).then((navigated) => {
      if (!navigated) setInline(true);
    });
  }, [error, locale]);

  if (!inline || !error) return null;

  const text =
    message?.trim() ||
    apiErrorMessage(error, errorsCopy.loadFailed, {
      NOT_FOUND: errorsCopy.notFound,
    });
  const retryText = retryLabel ?? errorsCopy.retry;

  return (
    <div
      className="flex min-h-[12rem] flex-col items-center justify-center gap-4 rounded-xl border border-border bg-canvas px-4 py-8 text-center"
      role="alert"
    >
      <p className="max-w-md text-sm text-muted-foreground">{text}</p>
      {onRetry ? (
        <Button type="button" variant="outline" className="h-9 rounded-full px-5" onClick={onRetry}>
          {retryText}
        </Button>
      ) : null}
    </div>
  );
}