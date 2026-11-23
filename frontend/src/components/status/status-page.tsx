"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import {
  getStatusCopy,
  type StatusKind,
} from "@/content/status/messages";
import { checkBackendHealth } from "@/lib/dashboard-query-error";
import { cn } from "@/lib/cn";
import { localizePath } from "@/lib/locale";
import {
  canAutoReturnFromFatal,
  consumeStatusReturn,
  markFatalAutoReturn,
} from "@/lib/status-return";
import type { Locale } from "@/types/landing";

type StatusPageProps = {
  kind: StatusKind;
  locale: Locale;
  logoAlt: string;
  className?: string;
  onRetry?: () => void;
};

function canAutoRecover(kind: StatusKind): boolean {
  return kind === "offline" || kind === "fatal" || kind === "maintenance";
}

export function StatusPage({
  kind,
  locale,
  logoAlt,
  className,
  onRetry,
}: StatusPageProps) {
  const copy = getStatusCopy(locale);
  const homeHref = localizePath("/", locale);
  const loginHref = localizePath("/login", locale);
  const [recovering, setRecovering] = useState(false);
  const recoveringRef = useRef(false);

  const goBack = useCallback(() => {
    markFatalAutoReturn();
    window.location.assign(consumeStatusReturn(locale));
  }, [locale]);

  const tryRecover = useCallback(async (): Promise<boolean> => {
    if (recoveringRef.current) return false;
    recoveringRef.current = true;
    setRecovering(true);
    try {
      if (kind === "offline") {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          return false;
        }
        const healthy = await checkBackendHealth({ force: true });
        if (!healthy) return false;
        goBack();
        return true;
      }
      if (kind === "fatal" || kind === "maintenance") {
        if (kind === "fatal" && !canAutoReturnFromFatal()) {
          return false;
        }
        const healthy = await checkBackendHealth({ force: true });
        if (!healthy) return false;
        goBack();
        return true;
      }
      return false;
    } finally {
      recoveringRef.current = false;
      setRecovering(false);
    }
  }, [goBack, kind]);

  useEffect(() => {
    if (!canAutoRecover(kind)) return;
    // Fatal: no auto-return to dashboard — avoids ping-pong while a page API still fails.
    if (kind === "fatal") return;

    let cancelled = false;

    const run = () => {
      if (cancelled) return;
      void tryRecover();
    };

    run();

    if (kind === "offline") {
      window.addEventListener("online", run);
      return () => {
        cancelled = true;
        window.removeEventListener("online", run);
      };
    }

    return () => {
      cancelled = true;
    };
  }, [kind, tryRecover]);

  const retry = () => {
    if (onRetry) {
      onRetry();
      return;
    }
    if (canAutoRecover(kind)) {
      void tryRecover().then((ok) => {
        if (!ok) window.location.reload();
      });
      return;
    }
    window.location.reload();
  };

  let title = "";
  let text = "";
  let actions: ReactNode = null;

  if (kind === "maintenance") {
    title = copy.maintenance.title;
    text = copy.maintenance.text;
    actions = (
      <div className="mt-2 flex w-full max-w-[16rem] flex-col gap-2">
        <Button
          type="button"
          variant="primary"
          className="w-full min-h-11"
          loading={recovering}
          onClick={retry}
        >
          {copy.maintenance.retry}
        </Button>
        <Button href={homeHref} variant="ghost" className="w-full min-h-11">
          {copy.home}
        </Button>
      </div>
    );
  } else if (kind === "blocked") {
    title = copy.blocked.title;
    text = copy.blocked.text;
    actions = (
      <div className="mt-2 flex w-full max-w-[16rem] flex-col gap-2">
        <Button href={homeHref} variant="primary" className="w-full min-h-11">
          {copy.home}
        </Button>
        <Button href={loginHref} variant="ghost" className="w-full min-h-11">
          {copy.login}
        </Button>
      </div>
    );
  } else if (kind === "frozen") {
    title = copy.frozen.title;
    text = copy.frozen.text;
    actions = (
      <div className="mt-2 flex w-full max-w-[16rem] flex-col gap-2">
        <Button href={homeHref} variant="primary" className="w-full min-h-11">
          {copy.home}
        </Button>
        <Button href={loginHref} variant="ghost" className="w-full min-h-11">
          {copy.login}
        </Button>
      </div>
    );
  } else if (kind === "offline") {
    title = copy.offline.title;
    text = copy.offline.text;
    actions = (
      <div className="mt-2 flex w-full max-w-[16rem] flex-col gap-2">
        <Button
          type="button"
          variant="primary"
          className="w-full min-h-11"
          loading={recovering}
          onClick={retry}
        >
          {copy.offline.retry}
        </Button>
      </div>
    );
  } else if (kind === "fatal") {
    title = copy.fatal.title;
    text = copy.fatal.text;
    actions = (
      <div className="mt-2 flex w-full max-w-[16rem] flex-col gap-2">
        <Button
          type="button"
          variant="primary"
          className="w-full min-h-11"
          loading={recovering}
          onClick={retry}
        >
          {copy.fatal.retry}
        </Button>
        <Button href={homeHref} variant="ghost" className="w-full min-h-11">
          {copy.home}
        </Button>
      </div>
    );
  } else if (kind === "not_found") {
    title = copy.not_found.title;
    text = copy.not_found.text;
    actions = (
      <div className="mt-2 flex w-full max-w-[16rem] flex-col gap-2">
        <Button href={homeHref} variant="primary" className="w-full min-h-11">
          {copy.not_found.home}
        </Button>
      </div>
    );
  } else {
    title = copy.session_expired.title;
    text = copy.session_expired.text;
    actions = (
      <div className="mt-2 flex w-full max-w-[16rem] flex-col gap-2">
        <Button href={loginHref} variant="primary" className="w-full min-h-11">
          {copy.session_expired.cta}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="w-full min-h-11"
          onClick={retry}
        >
          {copy.session_expired.reload}
        </Button>
      </div>
    );
  }

  return (
    <main
      className={cn(
        "relative flex min-h-dvh w-full flex-col items-center justify-center",
        "bg-surface px-6 py-10 text-center",
        className,
      )}
      role="alert"
    >
      <div className="relative z-10 flex w-full max-w-[22rem] flex-col items-center gap-4 rounded-2xl bg-canvas p-6 sm:p-8">
        <Logo alt={logoAlt} href={homeHref} size="md" className="mb-1" />
        <h1 className="font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
          {title}
        </h1>
        <p className="text-sm leading-relaxed text-muted">{text}</p>
        {actions}
      </div>
    </main>
  );
}
