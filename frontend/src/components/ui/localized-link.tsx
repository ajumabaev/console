"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, type ComponentProps } from "react";

import {
  DEFAULT_LOCALE,
  getLocaleFromPathname,
  localizePath,
} from "@/lib/locale";
import type { Locale } from "@/types/landing";

type LocalizedLinkProps = ComponentProps<typeof Link>;

function useActiveLocale(): Locale {
  const pathname = usePathname();
  return getLocaleFromPathname(pathname) ?? DEFAULT_LOCALE;
}

/** Soft-nav link: localizes path and enables Next prefetch by default. */
export function LocalizedLink({
  href,
  prefetch = true,
  ...rest
}: LocalizedLinkProps) {
  const locale = useActiveLocale();
  const localizedHref =
    typeof href === "string" ? localizePath(href, locale) : href;

  return <Link href={localizedHref} prefetch={prefetch} {...rest} />;
}

export function useLocalizedRouter() {
  const router = useRouter();
  const locale = useActiveLocale();

  return useMemo(
    () => ({
      push: (href: string, opts?: { scroll?: boolean }) =>
        router.push(localizePath(href, locale), opts),
      replace: (href: string, opts?: { scroll?: boolean }) =>
        router.replace(localizePath(href, locale), opts),
      back: () => router.back(),
      forward: () => router.forward(),
      refresh: () => router.refresh(),
      prefetch: (href: string) => router.prefetch(localizePath(href, locale)),
    }),
    [locale, router],
  );
}
