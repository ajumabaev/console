import type { OrderStatusKey } from "@/content/dashboard/messages";

/** Shared dashboard order status chip colors (distinct from accent for in-progress steps). */
export const ORDER_STATUS_BADGE_TONE: Record<OrderStatusKey, string> = {
  new: "bg-[color-mix(in_srgb,#3b82f6_16%,transparent)] text-[#2563eb] dark:text-[#60a5fa]",
  confirmed:
    "bg-[color-mix(in_srgb,#6366f1_16%,transparent)] text-[#4f46e5] dark:text-[#a5b4fc]",
  assembling:
    "bg-[color-mix(in_srgb,#f97316_18%,transparent)] text-[#ea580c] dark:text-[#fb923c]",
  delivering:
    "bg-[color-mix(in_srgb,#0ea5e9_18%,transparent)] text-[#0284c7] dark:text-[#38bdf8]",
  completed: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  cancelled: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
};