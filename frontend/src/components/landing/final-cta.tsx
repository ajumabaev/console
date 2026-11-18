import Link from "next/link";

import { resolveHref } from "@/lib/href";
import type { LandingContent, Locale } from "@/types/landing";

type FinalCtaBannerProps = {
  content: LandingContent["finalCta"];
  locale: Locale;
};

/** Whole banner is the CTA — no nested button. */
export function FinalCtaBanner({ content, locale }: FinalCtaBannerProps) {
  return (
    <Link
      href={resolveHref(content.cta.href, locale)}
      className="group flex flex-col items-stretch justify-between gap-5 rounded-2xl bg-accent px-5 py-6 transition-[opacity,transform] duration-200 ease-out hover:opacity-95 active:scale-[0.995] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas sm:flex-row sm:items-center sm:gap-6 sm:px-10 sm:py-10"
    >
      <h2 className="max-w-xl font-display text-xl font-bold tracking-tight text-on-accent sm:text-3xl">
        {content.headline}
      </h2>
      <span className="inline-flex min-h-12 w-full shrink-0 items-center justify-center rounded-full bg-canvas px-6 py-3 text-base font-semibold tracking-tight text-ink sm:min-h-14 sm:w-auto sm:px-10 sm:text-lg">
        {content.cta.label}
      </span>
    </Link>
  );
}
