import type { OrderStatusKey } from "@/content/dashboard/messages";
import type { OrderTimelineStepKey } from "@/content/dashboard/order-detail";

export const ORDER_TIMELINE_STEPS: OrderTimelineStepKey[] = [
  "new",
  "confirmed",
  "assembling",
  "delivering",
  "completed",
];

export const ORDER_STATUS_TONE: Record<OrderStatusKey, string> = {
  new: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  confirmed: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  assembling: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  delivering: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  completed: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  cancelled: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
};

/** Map API status onto the 5-step pipeline index (cancelled is a branch). */
/** Visual highlight on the 5-step pipeline (new orders sit on «awaiting confirmation»). */
export function orderTimelineActiveIndex(status: OrderStatusKey): number {
  if (status === "new") return 1;
  return orderTimelineIndex(status);
}

export function orderTimelineIndex(status: OrderStatusKey): number {
  switch (status) {
    case "new":
      return 0;
    case "confirmed":
      return 1;
    case "assembling":
      return 2;
    case "delivering":
      return 3;
    case "completed":
      return 4;
    case "cancelled":
      return 0;
    default:
      return 0;
  }
}

/**
 * Furthest pipeline step reached before cancel (from status_events).
 * Cancel can sit on any active stage — not a separate 2-node timeline.
 */
export function orderCancelAtIndex(
  events: Array<{ status: string }>,
): number {
  let max = 0;
  for (const event of events) {
    const idx = ORDER_TIMELINE_STEPS.indexOf(
      event.status as OrderTimelineStepKey,
    );
    if (idx >= 0) max = Math.max(max, idx);
  }
  return max;
}

/** Normalize legacy `processing` from older clients/demo into assembling. */
export function normalizeOrderStatus(status: string): OrderStatusKey {
  if (status === "processing") return "assembling";
  if (
    status === "new" ||
    status === "confirmed" ||
    status === "assembling" ||
    status === "delivering" ||
    status === "completed" ||
    status === "cancelled"
  ) {
    return status;
  }
  return "new";
}
