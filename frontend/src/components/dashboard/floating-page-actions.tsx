"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/** Fixed bottom chrome — viewport inset + sidebar offset. */
export const floatingActionsClass =
  "pointer-events-none fixed inset-x-0 bottom-0 z-20 px-4 pb-4 sm:px-5 lg:left-[var(--sidebar-offset,0px)]";

/** Surface row inside the fixed chrome. */
export const floatingActionsInnerClass =
  "pointer-events-auto mx-auto flex w-full max-w-[1152px] gap-2 rounded-2xl bg-surface px-4 py-3 shadow-[0_8px_28px_rgb(0_0_0/0.10)] dark:shadow-[0_8px_28px_rgb(0_0_0/0.35)]";

type FloatingPageActionsProps = {
  /**
   * Must be a render function so spacer + bar each get a fresh tree
   * (same ReactNode cannot mount in two places).
   */
  children: () => ReactNode;
  /** Merged onto the inner surface (direction, justify, …). */
  className?: string;
};

/**
 * Fixed bottom action bar + in-flow invisible twin (same height from
 * first paint — no ResizeObserver flash / second scrollbar).
 */
export function FloatingPageActions({
  children,
  className,
}: FloatingPageActionsProps) {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none invisible select-none pb-4"
      >
        <div
          className={cn(
            floatingActionsInnerClass,
            "pointer-events-none shadow-none",
            className,
          )}
        >
          {children()}
        </div>
      </div>
      <div className={floatingActionsClass}>
        <div className={cn(floatingActionsInnerClass, className)}>
          {children()}
        </div>
      </div>
    </>
  );
}
