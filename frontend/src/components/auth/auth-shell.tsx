import { Suspense, type ReactNode } from "react";

import { ScrubSensitiveQuery } from "@/components/auth/scrub-sensitive-query";
import { Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/landing/language-switcher";
import { Container } from "@/components/ui/container";
import type { Locale } from "@/types/landing";

type AuthShellProps = {
  locale: Locale;
  logoAlt: string;
  homeHref: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
};

/** Shared borderless auth card layout. */
export function AuthShell({
  locale,
  logoAlt,
  homeHref,
  title,
  subtitle,
  children,
}: AuthShellProps) {
  return (
    <main className="flex min-h-dvh items-center bg-surface py-10 sm:py-14">
      <Suspense fallback={null}>
        <ScrubSensitiveQuery />
      </Suspense>
      <Container className="w-full">
        <div className="mx-auto w-full max-w-md rounded-2xl bg-canvas p-6 sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <Logo alt={logoAlt} href={homeHref} size="md" />
            <LanguageSwitcher locale={locale} />
          </div>
          <h1 className="mt-6 text-center font-display text-2xl font-bold tracking-tight text-ink">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-2 text-center text-sm leading-relaxed text-muted">
              {subtitle}
            </p>
          ) : null}
          <div className="mt-8">{children}</div>
        </div>
      </Container>
    </main>
  );
}
