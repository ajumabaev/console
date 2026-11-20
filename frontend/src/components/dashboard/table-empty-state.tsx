import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

type TableEmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  className?: string;
};

export function TableEmptyState({
  icon: Icon,
  title,
  description,
  className,
}: TableEmptyStateProps) {
  return (
    <div
      className={cn(
        "flex h-full min-h-0 flex-1 flex-col items-center justify-center rounded-2xl bg-surface px-6 py-16 text-center sm:py-20",
        className,
      )}
    >
      <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-inset text-ink">
        <Icon className="h-6 w-6" strokeWidth={1.75} aria-hidden />
      </span>
      <p className="text-sm font-semibold text-ink sm:text-base">{title}</p>
      <p className="mt-1 max-w-sm text-xs text-muted sm:text-sm">{description}</p>
    </div>
  );
}
