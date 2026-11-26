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
import { isEmbeddedMobileWebView, isStorefrontPrefetchEnabled } from "@/market/lib/mobile-webview";
import { schedulePrefetchWith } from "@/market/lib/prefetch-scheduler";

type LocalizedLinkProps = ComponentProps<typeof Link>;

function subscribeNoop() {
  return () => {};
}

function useClientFlag(read: () => boolean): boolean {
  return useSyncExternalStore(subscribeNoop, read, () => false);
}

function readViewportPrefetchSafe(): boolean {
  return isStorefrontPrefetchEnabled() && !isEmbeddedMobileWebView();
}

function useResolvedLocale(): Locale {
  const ctx = useLocaleContextOptional();
  const pathname = usePathname();
  if (ctx?.locale) return ctx.locale;
  return getLocaleFromPathname(pathname || "") || DEFAULT_LOCALE;
}

/**
 * `prefetch` omitted → Next "auto" prefetch (the store tree is static/ISR, so this already
 * carries the whole page). Browsers let Next prefetch on viewport; embedded WebViews (Telegram)
 * never get viewport flights — they prefetch the tapped target once, on pointer-down, through
 * the shared scheduler.
 * `prefetch={true}` → full prefetch where viewport prefetch is safe.
 * `prefetch={false}` → never.
 */
export function LocalizedLink({
  href,
  prefetch: prefetchProp,
  onPointerDown,
  ...rest
}: LocalizedLinkProps) {
  const viewportSafe = useClientFlag(readViewportPrefetchSafe);
  const enabled = useClientFlag(isStorefrontPrefetchEnabled);
  const router = useRouter();
  const locale = useResolvedLocale();
  const storeSlug = useStoreSlugOptional();
  const localizedHref =
    typeof href === "string" ? localizePath(href, locale, storeSlug) : href;

  const disabled = prefetchProp === false || !enabled;
  const prefetch = disabled ? false : viewportSafe ? prefetchProp : false;
  const intentPrefetch = !disabled && typeof localizedHref === "string";

  const handlePointerDown = (event: PointerEvent<HTMLAnchorElement>) => {
    onPointerDown?.(event);
    if (!intentPrefetch) return;
    schedulePrefetchWith(router, localizedHref as string, "intent");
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
      /** Queued through the shared scheduler (idle, concurrency-limited). */
      prefetch: (href: string, priority: "intent" | "tab" | "category" | "card" = "category") => {
        schedulePrefetchWith(router, localizePath(href, locale, storeSlug), priority);
      },
    }),
    [locale, router, storeSlug],
  );
}
