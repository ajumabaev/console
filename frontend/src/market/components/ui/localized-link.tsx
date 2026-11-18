"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, type ComponentProps } from "react";

import { useLocaleContext } from "@/market/components/locale-provider";
import { localizePath } from "@/market/lib/i18n/locale";

type LocalizedLinkProps = ComponentProps<typeof Link>;

export function LocalizedLink({ href, prefetch = true, ...rest }: LocalizedLinkProps) {
  const { locale } = useLocaleContext();
  const localizedHref = typeof href === "string" ? localizePath(href, locale) : href;

  return <Link href={localizedHref} prefetch={prefetch} {...rest} />;
}

export function useLocalizedRouter() {
  const router = useRouter();
  const { locale } = useLocaleContext();

  return useMemo(
    () => ({
      push: (href: string, opts?: { scroll?: boolean }) => router.push(localizePath(href, locale), opts),
      replace: (href: string, opts?: { scroll?: boolean }) => router.replace(localizePath(href, locale), opts),
      back: () => router.back(),
      forward: () => router.forward(),
      refresh: () => router.refresh(),
      prefetch: (href: string) => router.prefetch(localizePath(href, locale)),
    }),
    [locale, router],
  );
}
