import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

type PanelEmptyStateProps = {
  icon?: LucideIcon;
  title: string;
  description?: string;
  className?: string;
};

/** Compact empty state for dashboard cards (orders, charts, funnels). */
export function PanelEmptyState({
  icon: Icon,
  title,
  description,
  className,
}: PanelEmptyStateProps) {
  return (
    <div
      className={cn(
        "flex h-full min-h-0 flex-1 flex-col items-center justify-center px-4 py-10 text-center",
        className,
      )}
    >
      {Icon ? (
        <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-inset text-ink">
          <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden />
        </span>
      ) : null}
      <p className="text-sm font-semibold text-ink">{title}</p>
      {description ? (
        <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted">
          {description}
        </p>
      ) : null}
    </div>
  );
}
