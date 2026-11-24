"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useSyncExternalStore, type ComponentProps, type MouseEvent } from "react";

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
  isDeepStorefrontRoute,
  isPrimaryStorefrontTabPath,
  storefrontTabFromPath,
} from "@/market/lib/storefront-tabs";

type LocalizedLinkProps = ComponentProps<typeof Link>;

function subscribeNoop() {
  return () => {};
}

function useStorefrontRoutePrefetchEnabled(): boolean {
  return useSyncExternalStore(
    subscribeNoop,
    shouldPrefetchStorefrontRoutes,
    () => false,
  );
}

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
  const routePrefetch = useStorefrontRoutePrefetchEnabled();
  const prefetch =
    prefetchProp === false ? false : routePrefetch;
  const locale = useResolvedLocale();
  const storeSlug = useStoreSlugOptional();
  const pathname = usePathname();
  const router = useRouter();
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
    if (tabShellHandoff && typeof bare === "string") {
      const tab = storefrontTabFromPath(bare);
      if (tab) {
        event.preventDefault();
        tabCtx!.setTab(tab);
        return;
      }
    }
    if (typeof bare === "string" && isPrimaryStorefrontTabPath(bare)) {
      const current = stripLocale(pathname || "/");
      if (isDeepStorefrontRoute(current)) {
        event.preventDefault();
        const href =
          typeof localizedHref === "string"
            ? localizedHref
            : localizePath(bare, locale, storeSlug);
        router.replace(href);
      }
    }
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
        const localized = localizePath(href, locale, storeSlug);
        const current = stripLocale(
          typeof window !== "undefined" ? window.location.pathname : "/",
        );
        if (isPrimaryStorefrontTabPath(bare) && isDeepStorefrontRoute(current)) {
          router.replace(localized, opts);
          return;
        }
        router.push(localized, opts);
      },
      replace: (href: string, opts?: { scroll?: boolean }) =>
        router.replace(localizePath(href, locale, storeSlug), opts),
      back: () => router.back(),
      forward: () => router.forward(),
      refresh: () => router.refresh(),
      prefetch: (href: string) => {
        if (!shouldPrefetchStorefrontRoutes()) return;
        router.prefetch(localizePath(href, locale, storeSlug));
      },
    }),
    [locale, router, storeSlug, tabCtx],
  );
}