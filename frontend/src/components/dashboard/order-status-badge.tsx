import { Check, Clock3, X, type LucideIcon } from "lucide-react";

import type { OrderStatusKey } from "@/content/dashboard/messages";
import { cn } from "@/lib/cn";

export const orderStatusTone: Record<OrderStatusKey, string> = {
  new: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  confirmed: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  assembling: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  delivering: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  completed: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  cancelled: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
};

export const orderStatusIcon: Record<OrderStatusKey, LucideIcon> = {
  new: Clock3,
  confirmed: Clock3,
  assembling: Clock3,
  delivering: Clock3,
  completed: Check,
  cancelled: X,
};

type OrderStatusBadgeProps = {
  status: OrderStatusKey;
  label: string;
  className?: string;
};

/** Matches orders list table / mobile cards. */
export function OrderStatusBadge({ status, label, className }: OrderStatusBadgeProps) {
  const Icon = orderStatusIcon[status];
  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold",
        orderStatusTone[status],
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden />
      {label}
    </span>
  );
}