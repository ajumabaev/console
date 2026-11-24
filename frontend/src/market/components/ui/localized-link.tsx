"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, type ComponentProps, type MouseEvent } from "react";

import { useLocaleContextOptional } from "@/market/components/locale-provider";
import {
  useStorefrontTabOptional,
} from "@/market/components/layout/storefront-tab-provider";
import { useStoreSlugOptional } from "@/market/components/store-slug-provider";
import {
  DEFAULT_LOCALE,
  getLocaleFromPathname,
  localizePath,
  stripLocale,
  type Locale,
} from "@/market/lib/i18n/locale";
import { shouldPrefetchStorefrontRoutes } from "@/market/lib/mobile-webview";
import {
  isPrimaryStorefrontTabPath,
  storefrontTabFromPath,
} from "@/market/lib/storefront-tabs";

type LocalizedLinkProps = ComponentProps<typeof Link>;

function useResolvedLocale(): Locale {
  const ctx = useLocaleContextOptional();
  const pathname = usePathname();
  if (ctx?.locale) return ctx.locale;
  return getLocaleFromPathname(pathname || "") || DEFAULT_LOCALE;
}

export function LocalizedLink({
  href,
  prefetch: prefetchProp,
  onClick,
  ...rest
}: LocalizedLinkProps) {
  const prefetch = prefetchProp ?? shouldPrefetchStorefrontRoutes();
  const locale = useResolvedLocale();
  const storeSlug = useStoreSlugOptional();
  const tabCtx = useStorefrontTabOptional();
  const localizedHref =
    typeof href === "string" ? localizePath(href, locale, storeSlug) : href;

  const bare =
    typeof href === "string"
      ? (() => {
          const path = href.split("?")[0] || "/";
          return stripLocale(path);
        })()
      : null;

  const tabShellHandoff =
    tabCtx?.isTabShell &&
    tabCtx.isShowingPrimaryTabs &&
    typeof bare === "string" &&
    isPrimaryStorefrontTabPath(bare);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (!tabShellHandoff || typeof bare !== "string") return;
    const tab = storefrontTabFromPath(bare);
    if (!tab) return;
    event.preventDefault();
    tabCtx.setTab(tab);
  };

  return (
    <Link
      href={localizedHref}
      prefetch={tabShellHandoff ? false : prefetch}
      onClick={handleClick}
      {...rest}
    />
  );
}

export function useLocalizedRouter() {
  const router = useRouter();
  const locale = useResolvedLocale();
  const storeSlug = useStoreSlugOptional();

  const tabCtx = useStorefrontTabOptional();

  return useMemo(
    () => ({
      push: (href: string, opts?: { scroll?: boolean }) => {
        const bare = stripLocale(href.split("?")[0] || "/");
        if (
          tabCtx?.isTabShell &&
          tabCtx.isShowingPrimaryTabs &&
          isPrimaryStorefrontTabPath(bare)
        ) {
          const tab = storefrontTabFromPath(bare);
          if (tab) {
            tabCtx.setTab(tab);
            return;
          }
        }
        router.push(localizePath(href, locale, storeSlug), opts);
      },
      replace: (href: string, opts?: { scroll?: boolean }) =>
        router.replace(localizePath(href, locale, storeSlug), opts),
      back: () => router.back(),
      forward: () => router.forward(),
      refresh: () => router.refresh(),
      prefetch: (href: string) => router.prefetch(localizePath(href, locale, storeSlug)),
    }),
    [locale, router, storeSlug, tabCtx],
  );
}