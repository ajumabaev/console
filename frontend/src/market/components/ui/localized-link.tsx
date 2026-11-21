"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, type ComponentProps } from "react";

import { useLocaleContextOptional } from "@/market/components/locale-provider";
import { useStoreSlugOptional } from "@/market/components/store-slug-provider";
import {
  DEFAULT_LOCALE,
  getLocaleFromPathname,
  localizePath,
  type Locale,
} from "@/market/lib/i18n/locale";

type LocalizedLinkProps = ComponentProps<typeof Link>;

function useResolvedLocale(): Locale {
  const ctx = useLocaleContextOptional();
  const pathname = usePathname();
  if (ctx?.locale) return ctx.locale;
  return getLocaleFromPathname(pathname || "") || DEFAULT_LOCALE;
}

export function LocalizedLink({ href, prefetch = true, ...rest }: LocalizedLinkProps) {
  const locale = useResolvedLocale();
  const storeSlug = useStoreSlugOptional();
  const localizedHref =
    typeof href === "string" ? localizePath(href, locale, storeSlug) : href;

  return <Link href={localizedHref} prefetch={prefetch} {...rest} />;
}

export function useLocalizedRouter() {
  const router = useRouter();
  const locale = useResolvedLocale();
  const storeSlug = useStoreSlugOptional();

  return useMemo(
    () => ({
      push: (href: string, opts?: { scroll?: boolean }) =>
        router.push(localizePath(href, locale, storeSlug), opts),
      replace: (href: string, opts?: { scroll?: boolean }) =>
        router.replace(localizePath(href, locale, storeSlug), opts),
      back: () => router.back(),
      forward: () => router.forward(),
      refresh: () => router.refresh(),
      prefetch: (href: string) => router.prefetch(localizePath(href, locale, storeSlug)),
    }),
    [locale, router, storeSlug],
  );
}
