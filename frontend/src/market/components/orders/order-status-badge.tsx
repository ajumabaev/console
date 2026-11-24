"use client";

import { dictionaries } from "@/market/lib/i18n";
import { cn } from "@/market/lib/cn";
import { orderStatusKey, type OrderStatus } from "@/market/lib/orders";
import { useClientLocale } from "@/market/lib/use-client-locale";

/** Per-status tones — list + order detail (each pipeline step visually distinct). */
export const marketOrderStatusTone: Record<OrderStatus, string> = {
  pending_payment: "bg-gold-muted text-gold",
  paid: "bg-[color-mix(in_srgb,var(--ink)_10%,var(--cream))] text-ink",
  new: "bg-[color-mix(in_srgb,var(--gold)_14%,transparent)] text-gold",
  confirmed:
    "bg-[color-mix(in_srgb,var(--gold)_22%,var(--cream))] text-[color-mix(in_srgb,var(--gold)_78%,var(--ink))]",
  fulfilling: "bg-[color-mix(in_srgb,#d97706_16%,var(--cream))] text-[#b45309]",
  assembling: "bg-[color-mix(in_srgb,#ea580c_14%,var(--cream))] text-[#c2410c]",
  shipped: "bg-[color-mix(in_srgb,#0891b2_16%,var(--cream))] text-[#0e7490]",
  delivering: "bg-[color-mix(in_srgb,#0284c7_14%,var(--cream))] text-[#0369a1]",
  completed: "bg-[color-mix(in_srgb,#16a34a_16%,var(--cream))] text-[#15803d]",
  cancelled: "bg-[color-mix(in_srgb,var(--danger)_14%,transparent)] text-[var(--danger)]",
  expired: "bg-ink/5 text-muted",
  failed: "bg-[color-mix(in_srgb,var(--danger)_18%,transparent)] text-[var(--danger)]",
};

function fallbackTone(status: string): string {
  return marketOrderStatusTone[status as OrderStatus] ?? "bg-ink/5 text-muted";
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