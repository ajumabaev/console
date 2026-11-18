import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/** Splash shimmer bone — StoreBox tokens, NikoVella-style sweep. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn("storebox-skeleton rounded-lg", className)} aria-hidden />
  );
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
    <div
      className={cn("storebox-skeleton-block", className)}
      aria-busy
      aria-label={label}
    >
      {children}
    </div>
  );
}

/** Table chrome: toolbar + header + rows (main content only). */
export function TableRowsSkeleton({
  rows = 6,
  columns = 5,
  label = "Loading table",
}: {
  rows?: number;
  columns?: number;
  label?: string;
}) {
  return (
    <SkeletonBlock className="flex flex-col gap-4" label={label}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Skeleton className="h-10 min-h-10 w-full flex-1 rounded-full" />
        <div className="flex shrink-0 gap-2">
          <Skeleton className="h-10 w-24 rounded-full" />
          <Skeleton className="h-10 w-24 rounded-full" />
          <Skeleton className="h-10 w-10 rounded-full" />
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl bg-surface">
        <div className="flex gap-3 border-b border-border px-4 py-3">
          {Array.from({ length: columns }).map((_, i) => (
            <Skeleton
              key={i}
              className={cn("h-3", i === 0 ? "w-8" : "w-16 flex-1")}
            />
          ))}
        </div>
        <div className="divide-y divide-border">
          {Array.from({ length: rows }).map((_, row) => (
            <div key={row} className="flex items-center gap-3 px-4 py-3.5">
              {Array.from({ length: columns }).map((_, col) => (
                <Skeleton
                  key={col}
                  className={cn(
                    "h-3.5",
                    col === 0 ? "w-8 shrink-0" : "min-w-0 flex-1",
                    col === columns - 1 && "max-w-[5rem]",
                  )}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </SkeletonBlock>
  );
}

/** Overview / analytics-style page: metric cards + chart + list. */
export function DashboardPageSkeleton({
  label = "Loading dashboard",
}: {
  label?: string;
}) {
  return (
    <SkeletonBlock className="flex flex-col gap-4" label={label}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-2xl bg-surface p-4">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="mt-3 h-7 w-24" />
            <Skeleton className="mt-2 h-3 w-12" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_17.5rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="rounded-2xl bg-surface p-4">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-20 rounded-full" />
            </div>
            <Skeleton className="mt-6 h-40 w-full rounded-xl" />
          </div>
          <div className="rounded-2xl bg-surface p-4">
            <Skeleton className="h-4 w-32" />
            <div className="mt-4 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between gap-3">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-3.5 w-16" />
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl bg-surface p-4">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-4 h-24 w-full rounded-xl" />
            <Skeleton className="mt-3 h-9 w-full rounded-full" />
          </div>
          <div className="rounded-2xl bg-surface p-4">
            <Skeleton className="h-4 w-24" />
            <div className="mt-4 space-y-2.5">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full rounded-full" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </SkeletonBlock>
  );
}
