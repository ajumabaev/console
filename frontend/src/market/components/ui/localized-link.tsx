"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useSyncExternalStore, type ComponentProps, type PointerEvent } from "react";

import { useLocaleContextOptional } from "@/market/components/locale-provider";
import { useStoreSlugOptional } from "@/market/components/store-slug-provider";
import {
  DEFAULT_LOCALE,
  getLocaleFromPathname,
  localizePath,
  type Locale,
} from "@/market/lib/i18n/locale";
import { shouldPrefetchAllRoutes, shouldPrefetchPrimaryTabs } from "@/market/lib/mobile-webview";

type LocalizedLinkProps = ComponentProps<typeof Link>;

function subscribeNoop() {
  return () => {};
}

function useClientFlag(read: () => boolean): boolean {
  return useSyncExternalStore(subscribeNoop, read, () => false);
}

function useResolvedLocale(): Locale {
  const ctx = useLocaleContextOptional();
  const pathname = usePathname();
  if (ctx?.locale) return ctx.locale;
  return getLocaleFromPathname(pathname || "") || DEFAULT_LOCALE;
}

/**
 * `prefetch` omitted → viewport prefetch only where bulk prefetch is safe (not in TG WebView).
 * `prefetch` explicit `true` (bottom-nav tabs) → viewport prefetch on desktop/browser;
 * in TG it becomes a single prefetch on touch intent (no parallel viewport flights).
 * `prefetch={false}` → never.
 */
export function LocalizedLink({
  href,
  prefetch: prefetchProp,
  onPointerDown,
  ...rest
}: LocalizedLinkProps) {
  const allRoutes = useClientFlag(shouldPrefetchAllRoutes);
  const primaryTabs = useClientFlag(shouldPrefetchPrimaryTabs);
  const router = useRouter();
  const locale = useResolvedLocale();
  const storeSlug = useStoreSlugOptional();
  const localizedHref =
    typeof href === "string" ? localizePath(href, locale, storeSlug) : href;

  const prefetch = prefetchProp === false ? false : allRoutes;
  const intentPrefetch =
    prefetchProp === true && !allRoutes && primaryTabs && typeof localizedHref === "string";

  const handlePointerDown = (event: PointerEvent<HTMLAnchorElement>) => {
    onPointerDown?.(event);
    if (!intentPrefetch) return;
    try {
      router.prefetch(localizedHref as string);
    } catch {
      /* ignore */
    }
  };

  return (
    <Link
      href={localizedHref}
      prefetch={prefetch}
      onPointerDown={intentPrefetch || onPointerDown ? handlePointerDown : undefined}
      {...rest}
    />
  );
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
      prefetch: (href: string) => {
        if (!shouldPrefetchAllRoutes()) return;
        router.prefetch(localizePath(href, locale, storeSlug));
      },
    }),
    [locale, router, storeSlug],
  );
}