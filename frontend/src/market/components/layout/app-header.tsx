"use client";

import { useStorefrontDisplayPath } from "@/market/components/layout/storefront-tab-provider";
import { dictionaries } from "@/market/lib/i18n";
import { useHeaderTitleState } from "@/market/lib/hooks/use-page-header-title";
import { resolveAppHeaderTitle } from "@/market/lib/route-titles";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { cn } from "@/market/lib/cn";
/** Title-only top bar (StarPay-style page title; no search/cart/profile chrome). */
export function AppHeader() {
  const pathname = useStorefrontDisplayPath();
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const routeTitle = resolveAppHeaderTitle(pathname, t);
  const titleState = useHeaderTitleState();
  if (titleState.mode === "hidden") {
    return null;
  }
  const title =
    titleState.mode === "title"
      ? titleState.title
      : titleState.mode === "idle"
        ? routeTitle
        : null;
  const titleLoading = titleState.mode === "loading";

  const visible = titleLoading || Boolean((title || "").trim());
  if (!visible) {
    return null;
  }

  return (
    <header
      className={cn(
        "niko-header-flush h-[var(--header-h)] w-full shrink-0 bg-cream",
        "pt-[env(safe-area-inset-top,0px)]",
      )}
    >
      <div className="flex h-full items-center justify-center px-4">
        <h1
          className="max-w-[80%] truncate text-center font-display text-base font-extrabold tracking-tight text-ink"
          aria-busy={titleLoading}
        >
          {titleLoading ? (
            <span className="niko-skeleton mx-auto block h-4 w-36" aria-hidden />
          ) : (
            title
          )}
        </h1>
      </div>
    </header>
  );
}
