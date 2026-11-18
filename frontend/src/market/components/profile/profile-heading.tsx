"use client";

import { CaretLeft } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { useProfileBackHref } from "@/market/components/profile/profile-shell";
import { LocalizedLink } from "@/market/components/ui/localized-link";
import { dictionaries } from "@/market/lib/i18n";
import { useClientLocale } from "@/market/lib/use-client-locale";

/** Page body under AppHeader — optional back control; title lives in the header. */
export function ProfileHeading({
  subtitle,
  intro,
  children,
}: {
  title?: string;
  subtitle?: string;
  intro?: string;
  children: ReactNode;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const backHref = useProfileBackHref();

  return (
    <>
      {backHref || subtitle || intro ? (
        <header className="mb-6">
          {backHref ? (
            <LocalizedLink
              href={backHref}
              aria-label={t.goBack}
              className="-ml-1 inline-flex h-10 w-10 items-center justify-center text-ink no-underline"
            >
              <CaretLeft weight="thin" size={22} />
            </LocalizedLink>
          ) : null}
          {subtitle ? <p className="mt-2 font-sans text-[14px] tracking-wide text-muted">{subtitle}</p> : null}
          {intro ? (
            <p className="mt-3 max-w-[36rem] font-sans text-[14px] leading-[1.75] tracking-wide text-muted">{intro}</p>
          ) : null}
        </header>
      ) : null}
      <div>{children}</div>
    </>
  );
}
