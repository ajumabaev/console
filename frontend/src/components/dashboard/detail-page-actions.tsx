import type { ReactNode } from "react";

import {
  dashboardScrollBleedInnerClass,
  dashboardScrollBleedOuterClass,
  dashboardScrollRowClass,
} from "@/components/dashboard/dashboard-toolbar";
import { cn } from "@/lib/cn";

type DetailPageActionsProps = {
  children: ReactNode;
  className?: string;
  "aria-label"?: string;
};

/**
 * Detail primary actions: same bleed + overflow-x as filter chips.
 * Use below `lg` (header keeps them from `lg` up).
 */
export function DetailPageActions({
  children,
  className,
  "aria-label": ariaLabel,
}: DetailPageActionsProps) {
  return (
    <div className={cn(dashboardScrollBleedOuterClass, className)}>
      <div
        role="toolbar"
        aria-label={ariaLabel}
        className={cn(dashboardScrollRowClass, dashboardScrollBleedInnerClass)}
      >
        {children}
      </div>
    </div>
  );
}
