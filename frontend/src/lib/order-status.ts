import type { OrderStatusKey } from "@/content/dashboard/messages";
import type { OrderTimelineStepKey } from "@/content/dashboard/order-detail";

import { ORDER_STATUS_BADGE_TONE } from "@/lib/order-status-tones";

export const ORDER_TIMELINE_STEPS: OrderTimelineStepKey[] = [
  "new",
  "confirmed",
  "assembling",
  "delivering",
  "completed",
];

export const ORDER_STATUS_TONE: Record<OrderStatusKey, string> = ORDER_STATUS_BADGE_TONE;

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
 * Timeline step where cancel is shown — matches the stage the order was on
 * (e.g. `new` → «awaiting confirmation» at index 1, not the «new» node 0).
 */
export function orderCancelAtIndex(
  events: Array<{ status: string; from_status?: string | null }>,
): number {
  const cancelEvent = events.find(
    (event) => normalizeOrderStatus(event.status) === "cancelled",
  );
  const fromRaw = (cancelEvent?.from_status ?? "").trim();
  if (fromRaw) {
    const fromKey = normalizeOrderStatus(fromRaw);
    if (fromKey !== "cancelled") {
      return orderTimelineActiveIndex(fromKey);
    }
  }

  let max = 0;
  for (const event of events) {
    const key = normalizeOrderStatus(event.status);
    if (key === "cancelled") continue;
    if (!ORDER_TIMELINE_STEPS.includes(key as OrderTimelineStepKey)) continue;
    const visual =
      key === "new" ? orderTimelineActiveIndex("new") : orderTimelineIndex(key);
    max = Math.max(max, visual);
  }
  if (cancelEvent && max === 0 && !fromRaw) {
    return orderTimelineActiveIndex("new");
  }
  return max;
}

/** ISO timestamp of the cancellation event, if any. */
export function orderCancelEventAt(
  events: Array<{ status: string; at?: string }>,
): string | null {
  const hit = events.find(
    (event) => normalizeOrderStatus(event.status) === "cancelled",
  );
  return hit?.at?.trim() || null;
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
