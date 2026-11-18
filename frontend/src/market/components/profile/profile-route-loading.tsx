"use client";

import { OrdersListSkeleton, ProfileSettingsSkeleton } from "@/market/components/ui/skeleton";
import { ProfileHeading } from "@/market/components/profile/profile-heading";
import { cn } from "@/market/lib/cn";
import { dictionaries } from "@/market/lib/i18n";
import { useClientLocale } from "@/market/lib/use-client-locale";

/** Route/force loading: sticky full-width tabs + full-bleed stone list. */
export function OrdersPageLoading() {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];

  return (
    <>
      <nav
        className="sticky top-[var(--header-h)] z-40 border-b border-ink/10 bg-cream/95 backdrop-blur-md"
        role="tablist"
        aria-label={t.myOrders}
      >
        <div className="flex w-full items-stretch">
          <span
            className={cn(
              "flex h-11 flex-1 items-center justify-center border-b-2 border-ink px-2",
              "font-sans text-[13px] font-normal tracking-wide text-ink",
            )}
          >
            {t.ordersActive}
          </span>
          <span
            className={cn(
              "flex h-11 flex-1 items-center justify-center border-b-2 border-transparent px-2",
              "font-sans text-[13px] font-normal tracking-wide text-muted",
            )}
          >
            {t.ordersAll}
          </span>
        </div>
      </nav>
      <div className="flex min-h-[calc(100dvh-var(--header-h)-var(--bottom-nav-h)-2.75rem)] flex-col bg-stone">
        <OrdersListSkeleton count={3} />
      </div>
    </>
  );
}

/** Route/force loading: settings chrome + section bones. */
export function ProfileSettingsLoading() {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];

  return (
    <ProfileHeading title={t.settings}>
      <ProfileSettingsSkeleton />
    </ProfileHeading>
  );
}
