"use client";

import { Search } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/**
 * Horizontal chip/tab scroll row.
 * Pair with bleed wrapper (`-mx`) + inner `px` so end padding isn't
 * eaten by `overflow-x` on the same element.
 */
export const dashboardScrollRowClass =
  "flex flex-nowrap items-center gap-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden";

/**
 * Cancel parent `px-4` / `sm:px-5` — put on a wrapper WITHOUT overflow.
 * Width must grow with the negative margins (`100%` alone stays short).
 */
export const dashboardScrollBleedOuterClass =
  "-mx-4 w-[calc(100%+2rem)] sm:-mx-5 sm:w-[calc(100%+2.5rem)]";

/** Matching inset padding — put on the overflow scroller inside the wrapper. */
export const dashboardScrollBleedInnerClass = "px-4 sm:px-5";

/** Cancel parent bottom padding — pair with `dashboardScrollBleedBottomInnerClass`. */
export const dashboardScrollBleedBottomOuterClass = "-mb-4 sm:-mb-5";

/** Bottom inset inside a vertical overflow scroller (same idea as L/R bleed). */
export const dashboardScrollBleedBottomInnerClass = "pb-4 sm:pb-5";

/** Hide native scrollbars on chip/gallery scroll tracks. */
export const dashboardScrollHideBarClass =
  "[scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden";

/** @deprecated Prefer outer + inner split; kept for one-off className merges. */
export const dashboardScrollBleedClass = cn(
  dashboardScrollBleedOuterClass,
  dashboardScrollBleedInnerClass,
);

type DashboardFilterTabsProps = {
  children: ReactNode;
  className?: string;
  "aria-label"?: string;
  /**
   * Extend the scroll track to the padded parent edges (page main or card)
   * while keeping L/R padding inside — avoids clipped chips.
   * Turn off when nested beside a title in a flex row.
   */
  bleed?: boolean;
};

/** Status/segment tabs: always one row + overflow-x. */
export function DashboardFilterTabs({
  children,
  className,
  "aria-label": ariaLabel,
  bleed = true,
}: DashboardFilterTabsProps) {
  const row = (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        dashboardScrollRowClass,
        bleed && dashboardScrollBleedInnerClass,
        className,
      )}
    >
      {children}
    </div>
  );

  if (!bleed) return row;

  return <div className={dashboardScrollBleedOuterClass}>{row}</div>;
}

type DashboardTabsBarProps = {
  /** Tab buttons (rendered inside a horizontal scroll track). */
  tabs: ReactNode;
  /** Period / filters — sit beside tabs when space allows, wrap one-by-one. */
  actions?: ReactNode;
  className?: string;
  "aria-label"?: string;
};

/**
 * Page tabs + trailing actions.
 * Desktop: actions pinned to the far right (`justify-between`).
 * Narrow: actions wrap below before tabs scroll; `gap-2` stays fixed either way.
 * Tab scroller uses the same max-sm bleed as toolbar filters (-mx + px).
 */
export function DashboardTabsBar({
  tabs,
  actions,
  className,
  "aria-label": ariaLabel,
}: DashboardTabsBarProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2",
        className,
      )}
    >
      <div
        className={cn(
          "min-w-0 shrink-0",
          // Intrinsic width beside actions; full-bleed scroll row on narrow screens.
          "w-max max-w-full",
          "max-sm:-mx-4 max-sm:w-[calc(100%+2rem)] max-sm:max-w-none",
        )}
      >
        <div
          role="tablist"
          aria-label={ariaLabel}
          className={cn(dashboardScrollRowClass, "max-sm:px-4")}
        >
          {tabs}
        </div>
      </div>
      {actions ? <div className="shrink-0">{actions}</div> : null}
    </div>
  );
}

type DashboardToolbarProps = {
  /** Search field (gets min-width + grows). */
  search?: ReactNode;
  /**
   * Filter menus / export.
   * Stay on one horizontal row (overflow-x when tight); the whole group
   * wraps below search before individual chips split across lines.
   */
  filters?: ReactNode;
  /**
   * Create / primary CTA. On the filters row below search (`max-sm`) it
   * leads on the left; from `sm` it stays at the trailing end.
   */
  primaryAction?: ReactNode;
  className?: string;
};

/**
 * List page toolbar:
 * - search prefers its own row when space is tight (`basis: 100%` → `14rem` from sm)
 * - filters beside search: intrinsic width, no overflow clip (wrap as a group instead)
 * - filters on their own row (below search): full-width + overflow-x
 */
export function DashboardToolbar({
  search,
  filters,
  primaryAction,
  className,
}: DashboardToolbarProps) {
  const hasFilterRow = Boolean(filters) || Boolean(primaryAction);

  return (
    <div className={cn("flex min-w-0 flex-wrap items-center gap-2", className)}>
      {search ? (
        <div className="min-w-0 w-full flex-[1_1_100%] sm:min-w-[14rem] sm:flex-[1_1_14rem]">
          {search}
        </div>
      ) : null}
      {hasFilterRow ? (
        <div
          className={cn(
            "min-w-0 w-full",
            // Bleed only below sm — `cn` has no twMerge, so don't fight sm:px-5 with sm:px-0.
            "max-sm:-mx-4 max-sm:w-[calc(100%+2rem)]",
            // Beside search from sm: intrinsic width, no extra padding.
            "sm:w-auto sm:max-w-full sm:flex-none",
          )}
        >
          <div
            className={cn(
              "flex w-full flex-nowrap items-center gap-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden",
              "max-sm:px-4",
            )}
          >
            {filters}
            {primaryAction ? (
              <div className="max-sm:order-first shrink-0 sm:order-last sm:ml-auto">
                {primaryAction}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

type DashboardToolbarSearchProps = {
  value: string;
  onChange: (value: string) => void;
  /** When set, search runs on Enter instead of on each keystroke. */
  onSubmit?: () => void;
  placeholder: string;
  className?: string;
};

/** Standard dashboard search input for toolbars. */
export function DashboardToolbarSearch({
  value,
  onChange,
  onSubmit,
  placeholder,
  className,
}: DashboardToolbarSearchProps) {
  return (
    <label className={cn("relative block min-w-0 w-full", className)}>
      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        strokeWidth={1.75}
        aria-hidden
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || !onSubmit) return;
          event.preventDefault();
          onSubmit();
        }}
        placeholder={placeholder}
        className="h-10 w-full rounded-full bg-surface py-2 pl-10 pr-4 text-sm text-ink outline-none ring-0 placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent/40"
      />
    </label>
  );
}
