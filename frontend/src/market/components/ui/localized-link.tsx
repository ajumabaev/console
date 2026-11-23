"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, type ComponentProps, type MouseEvent } from "react";

import { useLocaleContextOptional } from "@/market/components/locale-provider";
import { useStoreSlugOptional } from "@/market/components/store-slug-provider";
import {
  DEFAULT_LOCALE,
  getLocaleFromPathname,
  localizePath,
  type Locale,
} from "@/market/lib/i18n/locale";
import {
  hardNavigateTo,
  preferHardStorefrontNavigation,
} from "@/market/lib/storefront-navigation";

type LocalizedLinkProps = ComponentProps<typeof Link>;

function useResolvedLocale(): Locale {
  const ctx = useLocaleContextOptional();
  const pathname = usePathname();
  if (ctx?.locale) return ctx.locale;
  return getLocaleFromPathname(pathname || "") || DEFAULT_LOCALE;
}

export function LocalizedLink({
  href,
  prefetch = true,
  onClick,
  ...rest
}: LocalizedLinkProps) {
  const locale = useResolvedLocale();
  const storeSlug = useStoreSlugOptional();
  const pathname = usePathname();
  const localizedHref =
    typeof href === "string" ? localizePath(href, locale, storeSlug) : href;
  const hardNav = preferHardStorefrontNavigation();
  const effectivePrefetch = hardNav ? false : prefetch;

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (!hardNav || typeof localizedHref !== "string") return;
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    if (rest.target === "_blank") return;
    const targetPath = localizedHref.split(/[?#]/)[0] || "";
    if (!targetPath || targetPath === pathname) return;
    event.preventDefault();
    hardNavigateTo(localizedHref);
  };

  if (hardNav && typeof localizedHref === "string") {
    const { href: _omit, prefetch: _p, replace: _r, scroll: _s, ...anchorRest } = rest as Record<
      string,
      unknown
    >;
    void _omit;
    void _p;
    void _r;
    void _s;
    return (
      <a href={localizedHref} onClick={handleClick} {...(anchorRest as typeof rest)} />
    );
  }

  return (
    <Link
      href={localizedHref}
      prefetch={effectivePrefetch}
      onClick={handleClick}
      {...rest}
    />
  );
}

export function useLocalizedRouter() {
  const router = useRouter();
  const locale = useResolvedLocale();
  const storeSlug = useStoreSlugOptional();

  const hardNav = preferHardStorefrontNavigation();

  return useMemo(
    () => ({
      push: (href: string, opts?: { scroll?: boolean }) => {
        const path = localizePath(href, locale, storeSlug);
        if (hardNav) {
          hardNavigateTo(path);
          return;
        }
        router.push(path, opts);
      },
      replace: (href: string, opts?: { scroll?: boolean }) => {
        const path = localizePath(href, locale, storeSlug);
        if (hardNav) {
          hardNavigateTo(path);
          return;
        }
        router.replace(path, opts);
      },
      back: () => router.back(),
      forward: () => router.forward(),
      refresh: () => router.refresh(),
      prefetch: (href: string) => {
        if (hardNav) return;
        router.prefetch(localizePath(href, locale, storeSlug));
      },
    }),
    [hardNav, locale, router, storeSlug],
  );
}
