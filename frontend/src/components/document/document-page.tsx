import Link from "next/link";
import type { ReactNode } from "react";

import { Logo } from "@/components/brand/logo";
import { Container } from "@/components/ui/container";
import { localizePath } from "@/lib/locale";
import type { DocumentUi } from "@/types/document";
import type { Locale } from "@/types/landing";

type RelatedLink = {
  href: string;
  label: string;
};

type DocumentPageProps = {
  locale: Locale;
  logoAlt: string;
  ui: DocumentUi;
  title: string;
  intro: string;
  updated: string;
  related: RelatedLink[];
  children: ReactNode;
};

/** Universal legal/document shell used by terms, privacy, cookies, etc. */
export function DocumentPage({
  locale,
  logoAlt,
  ui,
  title,
  intro,
  updated,
  related,
  children,
}: DocumentPageProps) {
  const homeHref = localizePath("/", locale);

  return (
    <main className="min-h-dvh bg-canvas">
      <header className="border-b border-border">
        <Container className="flex h-[var(--header-h)] items-center justify-between gap-4">
          <Logo alt={logoAlt} href={homeHref} size="md" />
          <Link
            href={homeHref}
            className="text-sm font-medium text-muted transition-colors hover:text-ink"
          >
            {ui.backHome}
          </Link>
        </Container>
      </header>

      <Container className="py-10 sm:py-14">
        <article className="mx-auto max-w-3xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
            {ui.eyebrow}
          </p>
          <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {title}
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">
            {intro}
          </p>
          <p className="mt-4 text-xs font-medium uppercase tracking-[0.14em] text-muted">
            {ui.updatedLabel} {updated}
          </p>

          <div className="mt-8 border-t border-border pt-8">{children}</div>

          {related.length > 0 ? (
            <nav className="mt-10 border-t border-border pt-6" aria-label={ui.relatedLabel}>
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
                {ui.relatedLabel}
              </p>
              <ul className="mt-4 flex flex-col gap-3">
                {related.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="text-sm font-medium text-ink underline decoration-border underline-offset-4 transition-colors hover:text-accent"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </article>
      </Container>
    </main>
  );
}
