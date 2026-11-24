"use client";

import { dictionaries } from "@/market/lib/i18n";
import { cn } from "@/market/lib/cn";
import { orderStatusKey, type OrderStatus } from "@/market/lib/orders";
import { useClientLocale } from "@/market/lib/use-client-locale";

/** Per-status tones — list + order detail (pipeline steps visually distinct; no --gold accent alias). */
export const marketOrderStatusTone: Record<OrderStatus, string> = {
  pending_payment:
    "bg-[color-mix(in_srgb,#eab308_18%,var(--cream))] text-[#a16207]",
  paid: "bg-[color-mix(in_srgb,var(--ink)_8%,var(--cream))] text-ink",
  new: "bg-[color-mix(in_srgb,#3b82f6_16%,var(--cream))] text-[#2563eb]",
  confirmed: "bg-[color-mix(in_srgb,#6366f1_16%,var(--cream))] text-[#4f46e5]",
  fulfilling: "bg-[color-mix(in_srgb,#f97316_18%,var(--cream))] text-[#ea580c]",
  assembling: "bg-[color-mix(in_srgb,#f97316_18%,var(--cream))] text-[#ea580c]",
  shipped: "bg-[color-mix(in_srgb,#14b8a6_16%,var(--cream))] text-[#0f766e]",
  delivering: "bg-[color-mix(in_srgb,#0ea5e9_18%,var(--cream))] text-[#0284c7]",
  completed: "bg-[color-mix(in_srgb,#16a34a_16%,var(--cream))] text-[#15803d]",
  cancelled: "bg-[color-mix(in_srgb,var(--danger)_14%,transparent)] text-[var(--danger)]",
  expired: "bg-ink/5 text-muted",
  failed: "bg-[color-mix(in_srgb,var(--danger)_18%,transparent)] text-[var(--danger)]",
};

const TONE_ALIASES: Record<string, OrderStatus> = {
  processing: "assembling",
};

function resolveToneStatus(status: string): OrderStatus | null {
  const mapped = TONE_ALIASES[status];
  if (mapped) return mapped;
  if (status in marketOrderStatusTone) return status as OrderStatus;
  return null;
}

function fallbackTone(status: string): string {
  const key = resolveToneStatus(status);
  if (key) return marketOrderStatusTone[key];
  return "bg-ink/5 text-muted";
}

type MarketOrderStatusBadgeProps = {
  status: string;
  className?: string;
};

export function MarketOrderStatusBadge({ status, className }: MarketOrderStatusBadgeProps) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const labelKey = orderStatusKey(status);
  const label = (t[labelKey as keyof typeof t] as string) ?? status;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-control px-2.5 py-1 font-sans text-[11px] font-medium tracking-wide",
        fallbackTone(status),
        className,
      )}
    >
      {label}
    </span>
  );
}