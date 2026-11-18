import type { ReactNode } from "react";

import { LocalizedLink } from "@/market/components/ui/localized-link";
import { dictionaries } from "@/market/lib/i18n";
import type { Locale } from "@/market/lib/i18n/locale";

export function LegalPage({
  locale,
  eyebrow,
  title,
  intro,
  updated,
  related,
  children,
}: {
  locale: Locale;
  eyebrow: string;
  title: string;
  intro: string;
  updated?: string;
  related?: { href: string; label: string }[];
  children: ReactNode;
}) {
  const t = dictionaries[locale];

  return (
    <main className="min-h-dvh bg-cream pt-[var(--header-h)] pb-10">
      <article>
        <div className="site-wrap py-8">
          <header>
            <p className="font-sans text-[11px] font-normal uppercase tracking-[0.2em] text-ink/45">
              {eyebrow}
            </p>
            <h1 className="mt-3 text-balance font-display text-[1.35rem] font-extrabold leading-tight tracking-tight text-ink">
              {title}
            </h1>
            <p className="mt-4 font-sans text-[13px] font-normal leading-relaxed tracking-wide text-muted">
              {intro}
            </p>
            {updated ? (
              <p className="mt-4 font-sans text-[11px] font-normal uppercase tracking-[0.16em] text-ink/40">
                {t.lastUpdated} {updated}
              </p>
            ) : null}
          </header>

          <div className="mt-8 border-t border-ink/10 pt-8">{children}</div>

          {related && related.length > 0 ? (
            <nav className="mt-10 border-t border-ink/10 pt-6">
              <p className="font-sans text-[11px] font-normal uppercase tracking-[0.2em] text-ink/40">
                {t.legalNotice}
              </p>
              <ul className="mt-4 flex flex-col gap-3">
                {related.map((item) => (
                  <li key={item.href}>
                    <LocalizedLink
                      href={item.href}
                      className="font-sans text-[13px] font-normal tracking-wide text-ink underline decoration-ink/25 underline-offset-4"
                    >
                      {item.label}
                    </LocalizedLink>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      </article>
    </main>
  );
}
