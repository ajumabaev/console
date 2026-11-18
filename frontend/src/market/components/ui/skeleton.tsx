import type { ReactNode } from "react";

import { cn } from "@/market/lib/cn";

const PRODUCT_GRID = "grid grid-cols-2 gap-x-3 gap-y-8";

/** Premium shimmer bone — soft accent-tinted sweep (StarPay-style, StoreBox tokens). */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("niko-skeleton", className)} aria-hidden />;
}

export function SkeletonBlock({
  children,
  className,
  label = "Loading",
}: {
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <div className={cn("niko-skeleton-block", className)} aria-busy aria-label={label}>
      {children}
    </div>
  );
}

/** Catalog / search chip row — matches CatalogView pill chips. */
export function CatalogChipsSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div
      className="catalog-chips site-wrap flex flex-nowrap items-center gap-2.5 overflow-x-auto py-4"
      aria-hidden
    >
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton
          key={i}
          className={cn("h-8 shrink-0 rounded-full", i % 2 === 0 ? "w-16" : "w-24")}
        />
      ))}
    </div>
  );
}

/** Product card matching ProductCard layout. */
export function ProductCardSkeleton() {
  return (
    <div className="min-w-0" aria-hidden>
      <Skeleton className="aspect-[3/4] w-full overflow-hidden rounded-card" />
      <div className="mt-3 space-y-1">
        <Skeleton className="h-3.5 w-1/3" />
        <Skeleton className="h-3 w-3/4" />
      </div>
    </div>
  );
}

/** Orders list card matching OrderCard. */
export function OrderCardSkeleton() {
  return (
    <div className="site-wrap" aria-hidden>
      <div className="flex items-center justify-between gap-4 pt-6 pb-3">
        <div className="min-w-0 space-y-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-44" />
        </div>
        <Skeleton className="h-6 w-20 shrink-0 rounded-control" />
      </div>
      <div className="flex gap-2 overflow-x-auto border-b border-ink/10 py-4">
        <Skeleton className="aspect-[3/4] w-[3.75rem] shrink-0 rounded-card" />
        <Skeleton className="aspect-[3/4] w-[3.75rem] shrink-0 rounded-card" />
        <Skeleton className="aspect-[3/4] w-[3.75rem] shrink-0 rounded-card" />
      </div>
      <div className="flex items-center justify-between gap-6 pt-5 pb-[25px]">
        <div className="space-y-2">
          <Skeleton className="h-3 w-14" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-3 w-24" />
      </div>
    </div>
  );
}

export function OrdersListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <SkeletonBlock className="flex flex-1 flex-col bg-stone" label="Loading orders">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="contents">
          <div className="h-2.5 shrink-0 bg-stone" aria-hidden />
          <div
            className={cn(
              "overflow-hidden bg-cream",
              count <= 1
                ? "rounded-t-card"
                : i === 0 || i < count - 1
                  ? "rounded-card"
                  : "rounded-t-card",
              i === count - 1 && "flex-1",
            )}
          >
            <OrderCardSkeleton />
          </div>
        </div>
      ))}
    </SkeletonBlock>
  );
}

/** Cart line matching CartItemCard (checkbox thumb + trash + stepper). */
export function CartItemRowSkeleton({ showDivider = true }: { showDivider?: boolean }) {
  return (
    <div className={cn("py-5", showDivider && "border-b border-ink/10")} aria-hidden>
      <div className="flex gap-3.5">
        <div className="relative w-[5.25rem] shrink-0">
          <Skeleton className="aspect-[3/4] w-full rounded-card" />
          <Skeleton className="absolute left-1.5 top-1.5 h-5 w-5 rounded-control" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1.5 py-1">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-3 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <Skeleton className="h-8 w-8 shrink-0 rounded-control" />
          </div>
          <div className="mt-auto flex justify-end pt-3">
            <Skeleton className="h-8 w-28 rounded-control" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Catalog / home: sticky chips + 2-col product grid (no AppHeader). */
export function CatalogPageSkeleton({ flushTop: _flushTop = true }: { flushTop?: boolean }) {
  return (
    <SkeletonBlock
      className="pt-[calc(env(safe-area-inset-top,0px)+var(--tg-safe-top,0px))] pb-[calc(var(--bottom-nav-h)+2rem)]"
      label="Loading catalog"
    >
      <div className="sticky top-0 z-40 bg-cream">
        <CatalogChipsSkeleton />
      </div>
      <div className={cn("site-wrap relative pt-6 pb-10", PRODUCT_GRID)}>
        {Array.from({ length: 6 }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    </SkeletonBlock>
  );
}

/** Search results — chrome (input) stays real; heading + grid match SearchView. */
export function SearchResultsSkeleton({
  mode = "desired",
}: {
  mode?: "desired" | "results";
}) {
  return (
    <SkeletonBlock label="Loading search results">
      {mode === "desired" ? (
        <div className="site-wrap mt-10">
          <Skeleton className="h-5 w-40" />
        </div>
      ) : (
        <div className="site-wrap mt-8">
          <Skeleton className="h-4 w-48" />
        </div>
      )}
      <div
        className={cn(
          "site-wrap relative pb-10",
          PRODUCT_GRID,
          mode === "desired" ? "pt-6" : "pt-8",
        )}
      >
        {Array.from({ length: 6 }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    </SkeletonBlock>
  );
}

/** Home first paint — chips flush under Telegram safe area. */
export function HomePageSkeleton() {
  return <CatalogPageSkeleton flushTop />;
}

/** Cart page — cream list only while loading (summary appears after load). */
export function CartPageSkeleton() {
  return (
    <main className="flex min-h-dvh flex-col bg-stone pt-[var(--header-h)]">
      <section className="flex-1 rounded-b-card bg-cream pb-[var(--bottom-nav-h)]">
        <div className="px-4 py-6">
          <div className="mx-auto w-full max-w-[48rem]">
            <SkeletonBlock className="space-y-0" label="Loading cart">
              <div className="mb-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-5 w-5 rounded-control" />
                  <Skeleton className="h-3.5 w-28" />
                </div>
                <Skeleton className="h-3.5 w-16" />
              </div>
              <CartItemRowSkeleton />
              <CartItemRowSkeleton showDivider={false} />
            </SkeletonBlock>
          </div>
        </div>
      </section>
    </main>
  );
}

/** Checkout shell — trenches + cards; pay CTA lives in bottom chrome. */
export function CheckoutPageSkeleton() {
  return (
    <main className="flex min-h-dvh flex-col bg-stone pt-[var(--header-h)]">
      <SkeletonBlock className="flex flex-1 flex-col" label="Loading checkout">
        <div className="px-4 py-5">
          <div className="mx-auto flex w-full max-w-[48rem] items-baseline justify-between gap-4">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>

        <div className="overflow-hidden rounded-card bg-cream">
          <div className="px-4 py-6">
            <div className="mx-auto w-full max-w-[48rem]">
              <Skeleton className="h-4 w-36" />
              <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-control bg-stone p-1">
                <div className="flex flex-col items-center gap-1.5 rounded-control bg-cream px-2 py-2">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-3 w-14" />
                </div>
                <div className="flex flex-col items-center gap-1.5 px-2 py-2 opacity-40">
                  <Skeleton className="h-3.5 w-16" />
                  <Skeleton className="h-3 w-12" />
                </div>
              </div>
              <div className="mt-6 space-y-4">
                <div>
                  <div className="flex gap-3">
                    <Skeleton className="h-11 w-11 shrink-0 rounded-control" />
                    <div className="min-w-0 flex-1 space-y-2 py-0.5">
                      <Skeleton className="h-3 w-40" />
                      <Skeleton className="h-3.5 w-28" />
                      <Skeleton className="h-3 w-44" />
                    </div>
                  </div>
                  <Skeleton className="mt-4 h-12 w-full rounded-control" />
                </div>
                <div className="flex items-center gap-3">
                  <Skeleton className="h-11 w-11 shrink-0 rounded-control" />
                  <div className="min-w-0 flex-1 space-y-2 py-0.5">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-3 w-36" />
                  </div>
                  <Skeleton className="h-4 w-4 shrink-0 rounded-full" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="h-2.5 shrink-0 bg-stone" aria-hidden />

        <div className="overflow-hidden rounded-card bg-cream">
          <div className="px-4 py-6">
            <Skeleton className="h-4 w-48" />
            <div className="mt-5 flex gap-2">
              <Skeleton className="aspect-[3/4] w-[3.75rem] shrink-0 rounded-card" />
              <Skeleton className="aspect-[3/4] w-[3.75rem] shrink-0 rounded-card" />
            </div>
          </div>
        </div>

        <div className="h-2.5 shrink-0 bg-stone" aria-hidden />

        <div className="overflow-hidden rounded-card bg-cream">
          <div className="px-4 py-6">
            <Skeleton className="h-4 w-32" />
            <div className="mt-4 space-y-3">
              <Skeleton className="h-[3.75rem] w-full rounded-control" />
              <Skeleton className="h-[3.75rem] w-full rounded-control" />
            </div>
          </div>
        </div>

        <div className="h-2.5 shrink-0 bg-stone" aria-hidden />

        <div className="flex flex-1 flex-col overflow-hidden rounded-t-card bg-cream pb-[var(--bottom-nav-h)]">
          <div className="px-6 py-12">
            <Skeleton className="h-4 w-28" />
            <div className="mt-8 space-y-5">
              <div className="flex justify-between gap-4">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-3 w-16" />
              </div>
              <div className="flex justify-between gap-4">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
            <div className="mt-8 flex justify-between gap-4 border-t border-ink/10 pt-6">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-4 w-20" />
            </div>
            <div className="mt-5 space-y-2">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-5/6" />
            </div>
          </div>
        </div>
      </SkeletonBlock>
    </main>
  );
}

/** Product detail — no AppHeader; CTA is bottom chrome only. */
export function ProductPageSkeleton() {
  return (
    <main
      className="flex min-h-dvh flex-col bg-stone"
      style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + var(--tg-safe-top, 0px))" }}
    >
      <SkeletonBlock className="rounded-b-card bg-cream" label="Loading product">
        <Skeleton className="aspect-[3/4] w-full" />
        <div className="px-6 py-12">
          <div className="mx-auto w-full max-w-[34rem]">
            <Skeleton className="h-6 w-[55%]" />
            <Skeleton className="mt-3 h-3.5 w-2/3" />

            <div className="mt-10">
              <Skeleton className="mb-4 h-[11px] w-14" />
              <div className="flex flex-wrap gap-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-6 w-6 shrink-0 rounded-full" />
                ))}
              </div>
            </div>

            <div className="mt-10 border-b border-ink/15 pb-6 pt-2">
              <div className="flex w-full items-center justify-between gap-4">
                <Skeleton className="h-[11px] w-12" />
                <div className="flex items-center gap-2">
                  <Skeleton className="h-[13px] w-10" />
                  <Skeleton className="h-3 w-3" />
                </div>
              </div>
            </div>

            <Skeleton className="mt-10 h-3 w-full max-w-[22rem]" />

            <div className="mt-10 space-y-2.5">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
            </div>

            <div className="mt-14 border-b border-ink/10">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between border-t border-ink/10 py-8">
                  <Skeleton className="h-[11px] w-36" />
                  <Skeleton className="h-3 w-3 shrink-0" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </SkeletonBlock>

      <div className="h-2.5 shrink-0 bg-stone" aria-hidden />

      <div
        className="flex flex-1 flex-col rounded-t-card bg-cream pb-[calc(var(--bottom-nav-h)+2rem)]"
        aria-hidden
      >
        <div className="flex h-11 w-full border-b border-ink/10">
          <div className="flex flex-1 items-center justify-center border-b-2 border-ink">
            <Skeleton className="h-3 w-28" />
          </div>
          <div className="flex flex-1 items-center justify-center border-b-2 border-transparent">
            <Skeleton className="h-3 w-28" />
          </div>
        </div>
        <div className={cn("site-wrap pt-6 pb-10", PRODUCT_GRID)}>
          {Array.from({ length: 4 }).map((_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </main>
  );
}

/** Account hub — mobile AccountMenu only. */
export function ProfileHubSkeleton() {
  return (
    <main className="bg-cream pt-[var(--header-h)] pb-[var(--bottom-nav-h)]">
      <SkeletonBlock className="site-wrap py-8" label="Loading account">
        <Skeleton className="h-2.5 w-24" />
        <Skeleton className="mt-4 h-7 w-40" />
        <div className="mt-8 border-t border-ink/10">
          <div className="flex items-center justify-between border-b border-ink/10 py-5">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-3 w-3" />
          </div>
          <div className="flex items-center justify-between border-b border-ink/10 py-5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-3 w-3" />
          </div>
        </div>
        <Skeleton className="mt-10 h-12 w-full rounded-control" />
      </SkeletonBlock>
    </main>
  );
}

/** Settings sections matching ProfileEditView. */
export function ProfileSettingsSkeleton() {
  return (
    <SkeletonBlock className="space-y-3" label="Loading settings">
      {Array.from({ length: 2 }).map((_, section) => (
        <div key={section} className="bg-cream">
          <div className="border-b border-ink/10 px-8 py-8">
            <Skeleton className="h-3 w-28" />
          </div>
          <div className="divide-y divide-ink/10 px-8">
            {Array.from({ length: section === 0 ? 3 : 1 }).map((_, row) => (
              <div key={row} className="flex items-center justify-between gap-6 py-6">
                <Skeleton className="h-3 w-24" />
                <div className="flex items-center gap-3">
                  <Skeleton className="h-3.5 w-20" />
                  <Skeleton className="h-3 w-3" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </SkeletonBlock>
  );
}

export function OrdersPageSkeleton() {
  return (
    <div className="flex min-h-[calc(100dvh-var(--header-h)-var(--bottom-nav-h)-2.75rem)] flex-col bg-stone">
      <OrdersListSkeleton count={3} />
    </div>
  );
}

export function OrderDetailPageSkeleton() {
  return (
    <div className="flex min-h-[calc(100dvh-var(--header-h))] flex-col bg-stone">
      <div className="overflow-hidden rounded-b-card bg-cream">
        <div className="px-4 py-5">
          <div className="mx-auto flex w-full max-w-[48rem] items-center justify-between gap-4">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-6 w-24 rounded-control" />
          </div>
        </div>
      </div>

      <div className="h-2.5 shrink-0 bg-stone" aria-hidden />

      <div className="overflow-hidden rounded-card bg-cream">
        <div className="px-4 py-6">
          <div className="mx-auto w-full max-w-[48rem]">
            <Skeleton className="h-4 w-28" />
            <div className="mt-6 space-y-5">
              <div className="space-y-1.5">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-3.5 w-40" />
              </div>
              <div className="space-y-1.5">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-3.5 w-56" />
              </div>
              <div className="space-y-1.5">
                <Skeleton className="h-3 w-14" />
                <Skeleton className="h-3.5 w-32" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="h-2.5 shrink-0 bg-stone" aria-hidden />

      <div className="overflow-hidden rounded-card bg-cream">
        <div className="space-y-0 px-4 py-6">
          {Array.from({ length: 2 }).map((_, i) => (
            <div
              key={i}
              className={cn(
                "flex gap-3 py-5",
                i > 0 && "border-t border-ink/10",
                i === 0 && "pt-0",
                i === 1 && "pb-0",
              )}
            >
              <Skeleton className="aspect-[3/4] w-[4.25rem] shrink-0 rounded-card" />
              <div className="min-w-0 flex-1 space-y-1.5 py-0.5">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="h-2.5 shrink-0 bg-stone" aria-hidden />

      <div className="overflow-hidden rounded-card bg-cream">
        <div className="px-4 py-6">
          <Skeleton className="h-4 w-28" />
          <div className="mt-4 space-y-3">
            <Skeleton className="h-[3.75rem] w-full rounded-control" />
            <Skeleton className="h-[3.75rem] w-full rounded-control" />
          </div>
        </div>
      </div>

      <div className="h-2.5 shrink-0 bg-stone" aria-hidden />

      <div className="flex flex-1 flex-col overflow-hidden rounded-t-card bg-cream">
        <div className="space-y-5 px-6 py-10">
          <Skeleton className="h-4 w-28" />
          <div className="flex justify-between gap-4">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3 w-16" />
          </div>
          <div className="flex justify-between gap-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-20" />
          </div>
          <div className="flex justify-between gap-4 border-t border-ink/10 pt-5">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-20" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Order success — hero + meta + CTAs. */
export function OrderSuccessPageSkeleton() {
  return (
    <div className="flex min-h-[calc(100dvh-var(--header-h))] flex-col bg-stone">
      <section className="overflow-hidden rounded-b-card bg-cream">
        <div className="flex flex-col items-center px-6 py-14">
          <Skeleton className="h-16 w-16 rounded-full" />
          <Skeleton className="mt-6 h-6 w-48" />
          <Skeleton className="mt-3 h-3 w-56" />
          <Skeleton className="mt-2 h-3 w-40" />
        </div>
      </section>
      <div className="h-2.5 shrink-0 bg-stone" aria-hidden />
      <section className="overflow-hidden rounded-card bg-cream">
        <div className="mx-auto w-full max-w-[48rem] space-y-5 px-4 py-6">
          <div className="flex justify-between gap-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3.5 w-16" />
          </div>
          <div className="flex justify-between gap-4">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
      </section>
      <div className="h-2.5 shrink-0 bg-stone" aria-hidden />
      <section className="flex flex-1 flex-col overflow-hidden rounded-t-card bg-cream pb-10">
        <div className="mx-auto flex w-full max-w-[48rem] flex-col gap-3 px-4 py-8">
          <Skeleton className="h-12 w-full rounded-control" />
          <Skeleton className="h-12 w-full rounded-control" />
        </div>
      </section>
    </div>
  );
}

/** Terms / privacy / cookies / FAQ — matches LegalPage layout. */
export function LegalPageSkeleton() {
  return (
    <main className="min-h-dvh bg-cream pt-[var(--header-h)] pb-10">
      <SkeletonBlock label="Loading">
        <div className="site-wrap py-8">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-3 h-7 w-3/4 max-w-xs" />
          <div className="mt-4 space-y-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
          <Skeleton className="mt-4 h-3 w-36" />
          <div className="mt-8 space-y-7 border-t border-ink/10 pt-8">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="space-y-2.5">
                <Skeleton className="h-3 w-10" />
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-4/5" />
              </div>
            ))}
          </div>
          <div className="mt-10 border-t border-ink/10 pt-6">
            <Skeleton className="h-3 w-24" />
            <div className="mt-4 flex flex-col gap-3">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        </div>
      </SkeletonBlock>
    </main>
  );
}
