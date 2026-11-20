import { Instagram, Send, Youtube } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { Container } from "@/components/ui/container";
import { resolveHref } from "@/lib/href";
import type { LandingContent, Locale } from "@/types/landing";

type FooterProps = {
  content: LandingContent["footer"];
  logoAlt: string;
  homeHref: string;
  locale: Locale;
};

const socialIcons: Record<
  LandingContent["footer"]["columns"]["social"][number]["network"],
  LucideIcon
> = {
  telegram: Send,
  instagram: Instagram,
  youtube: Youtube,
};

export function Footer({ content, logoAlt, homeHref, locale }: FooterProps) {
  const termsHref = resolveHref(content.legal.terms, locale);
  const privacyHref = resolveHref(content.legal.privacy, locale);

  return (
    <footer className="bg-surface">
      <Container className="py-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <Logo alt={logoAlt} href={homeHref} size="sm" />
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
              {content.tagline}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-ink">
              {content.columnTitles.product}
            </h3>
            <ul className="mt-3 space-y-2">
              {content.columns.product.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-sm text-muted transition-colors hover:text-ink"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-ink">
              {content.columnTitles.help}
            </h3>
            <ul className="mt-3 space-y-2">
              {content.columns.help.map((link) => (
                <li key={link.label}>
                  <a
                    href={resolveHref(link.href, locale)}
                    className="text-sm text-muted transition-colors hover:text-ink"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-ink">
              {content.columnTitles.social}
            </h3>
            <ul className="mt-3 flex gap-2">
              {content.columns.social.map((item) => {
                const Icon = socialIcons[item.network];
                if (!Icon) return null;
                return (
                  <li key={item.network}>
                    <a
                      href={item.href}
                      aria-label={item.network}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-inset text-muted transition-colors hover:text-ink"
                    >
                      <Icon className="h-4 w-4" strokeWidth={2.75} />
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted">{content.legal.copyright}</p>
          <div className="flex flex-wrap gap-4 text-sm text-muted">
            <Link href={termsHref} className="hover:text-ink">
              {content.legal.termsLabel}
            </Link>
            <Link href={privacyHref} className="hover:text-ink">
              {content.legal.privacyLabel}
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  );
}
