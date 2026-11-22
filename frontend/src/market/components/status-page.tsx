"use client";

import {
  CloudSlash,
  GearSix,
  House,
  LockKey,
  SignIn,
  Snowflake,
  TelegramLogo,
  WarningCircle,
} from "@phosphor-icons/react";
import type { ComponentType, ReactNode } from "react";

import { Button } from "@/market/components/ui/button";
import { LocalizedLink } from "@/market/components/ui/localized-link";
import { cn } from "@/market/lib/cn";
import { dictionaries, type Locale } from "@/market/lib/i18n";
import { openBotInTelegram } from "@/market/lib/telegram-webapp";

export type StatusKind =
  | "offline"
  | "fatal"
  | "maintenance"
  | "blocked"
  | "frozen"
  | "denied"
  | "session_expired"
  | "not_found";

type StatusGlyph = ComponentType<{
  weight?: "fill" | "regular" | "bold";
  size?: number | string;
  className?: string;
}>;

const STATUS_ICONS: Record<StatusKind, StatusGlyph> = {
  offline: CloudSlash,
  fatal: WarningCircle,
  maintenance: GearSix,
  blocked: LockKey,
  frozen: Snowflake,
  denied: TelegramLogo,
  session_expired: SignIn,
  not_found: WarningCircle,
};

function botHandle(botUsername?: string | null): string {
  return (botUsername || "").trim().replace(/^@/, "");
}

function reopenTelegramMiniApp(botUsername?: string | null) {
  const handle = botHandle(botUsername);
  if (handle) {
    openBotInTelegram(handle);
    return;
  }
  try {
    window.Telegram?.WebApp?.close?.();
  } catch {
    /* ignore */
  }
  window.location.reload();
}

export function StatusPage({
  kind,
  locale,
  botUsername,
  supportUrl,
  onRetry,
  className,
}: {
  kind: StatusKind;
  locale: Locale;
  botUsername?: string | null;
  supportUrl?: string | null;
  onRetry?: () => void;
  className?: string;
}) {
  const t = dictionaries[locale];
  const handle = botHandle(botUsername);
  const openUrl = kind === "denied" && handle ? `https://t.me/${handle}` : null;

  const copy: Record<StatusKind, { title: string; text: string; cta?: string }> = {
    offline: { title: t.offlineTitle, text: t.offlineText, cta: t.offlineCta },
    fatal: { title: t.fatalTitle, text: t.fatalText, cta: t.fatalCta },
    maintenance: { title: t.maintenanceTitle, text: t.maintenanceText, cta: t.maintenanceCta },
    blocked: { title: t.blockedTitle, text: t.blockedText },
    frozen: { title: t.frozenTitle, text: t.frozenText, cta: t.maintenanceCta },
    denied: {
      title: t.telegramRequiredTitle,
      text: t.telegramRequired,
      cta: openUrl ? t.telegramOpenCta : undefined,
    },
    session_expired: {
      title: t.sessionExpiredTitle,
      text: t.sessionExpiredText,
      cta: t.sessionExpiredCta,
    },
    not_found: { title: t.notFoundTitle, text: t.notFoundText, cta: t.notFoundCta },
  };

  const { title, text, cta } = copy[kind];
  const StatusIcon = STATUS_ICONS[kind];

  const retry = () => {
    if (onRetry) {
      onRetry();
      return;
    }
    window.location.reload();
  };

  let actions: ReactNode = null;
  if (kind === "offline" || kind === "fatal" || kind === "maintenance" || kind === "frozen") {
    actions = (
      <div className="mt-2 flex w-full max-w-[16rem] flex-col gap-2">
        <Button className="w-full rounded-full" onClick={retry}>
          {cta}
        </Button>
        {kind === "fatal" && supportUrl ? (
          <Button
            className="w-full"
            variant="ghost"
            onClick={() => {
              window.open(supportUrl, "_blank", "noopener,noreferrer");
            }}
          >
            {t.supportCta}
          </Button>
        ) : null}
      </div>
    );
  } else if (kind === "not_found") {
    actions = (
      <LocalizedLink
        href="/"
        className="mt-2 inline-flex h-12 w-full max-w-[16rem] items-center justify-center gap-2 rounded-full bg-cta px-6 font-sans text-[13px] font-semibold tracking-cta text-[var(--on-cta)] no-underline hover:bg-cta-hover"
      >
        <House weight="bold" size={16} aria-hidden />
        {cta}
      </LocalizedLink>
    );
  } else if (kind === "denied" && handle) {
    actions = (
      <Button className="mt-2 w-full max-w-[16rem] rounded-full" onClick={() => openBotInTelegram(handle)}>
        {cta}
      </Button>
    );
  } else if (kind === "session_expired") {
    actions = (
      <div className="mt-2 flex w-full max-w-[16rem] flex-col gap-2">
        <Button className="w-full rounded-full" onClick={() => reopenTelegramMiniApp(botUsername)}>
          {cta}
        </Button>
        <Button className="w-full" variant="ghost" onClick={retry}>
          {t.sessionExpiredReload}
        </Button>
      </div>
    );
  } else if (kind === "blocked" && supportUrl) {
    actions = (
      <Button
        className="mt-2 w-full max-w-[16rem] rounded-full"
        onClick={() => {
          window.open(supportUrl, "_blank", "noopener,noreferrer");
        }}
      >
        {t.supportCta}
      </Button>
    );
  }

  return (
    <main
      className={cn(
        "app-shell relative mx-auto flex min-h-dvh w-full flex-col items-center justify-center",
        "bg-cream px-6 py-10 text-center text-ink",
        // Shop not-found is nested under AppHeader / AccountFrame — cover chrome
        // so it matches full-screen gate statuses (offline / denied / etc.).
        kind === "not_found" && "fixed inset-0 z-[80]",
        className,
      )}
      role="alert"
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-80"
        style={{
          background:
            "radial-gradient(90% 55% at 50% 0%, color-mix(in srgb, var(--gold) 18%, transparent) 0%, transparent 70%)",
        }}
        aria-hidden
      />
      <div className="relative z-10 flex w-full max-w-[22rem] flex-col items-center gap-4">
        <div
          className="mb-1 inline-flex size-14 items-center justify-center rounded-full bg-surface text-ink shadow-[0_8px_24px_rgb(0_0_0/0.06)]"
          aria-hidden
        >
          <StatusIcon weight="fill" size={28} />
        </div>
        <h1 className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">{title}</h1>
        <p className="font-sans text-sm leading-relaxed text-muted">{text}</p>
        {actions}
      </div>
    </main>
  );
}
