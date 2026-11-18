export type PeriodKey = "7d" | "30d" | "90d" | "all";

export type ProductSortKey =
  | "newest"
  | "nameAsc"
  | "nameDesc"
  | "priceAsc"
  | "priceDesc"
  | "stockDesc";

export type CategorySortKey = "manual" | "nameAsc" | "nameDesc" | "productsDesc";

export const PERIOD_ORDER: PeriodKey[] = ["7d", "30d", "90d", "all"];

export const PRODUCT_SORT_ORDER: ProductSortKey[] = [
  "newest",
  "nameAsc",
  "nameDesc",
  "priceAsc",
  "priceDesc",
  "stockDesc",
];

export const CATEGORY_SORT_ORDER: CategorySortKey[] = [
  "manual",
  "nameAsc",
  "nameDesc",
  "productsDesc",
];

/** Mock age in days for order rows (by id). */
export const ORDER_DAYS_AGO: Record<string, number> = {
  "#SB-1048": 1,
  "#SB-1047": 1,
  "#SB-1046": 2,
  "#SB-1045": 2,
  "#SB-1044": 3,
  "#SB-1043": 3,
  "#SB-1042": 12,
  "#SB-1041": 25,
};

/** Mock age in days for customer last order (by id). null = never. */
export const CUSTOMER_DAYS_AGO: Record<string, number | null> = {
  u1: 0,
  u2: 1,
  u3: 2,
  u4: 5,
  u5: 0,
  u6: null,
  u7: 7,
  u8: 21,
};

export function periodMaxDays(period: PeriodKey): number | null {
  if (period === "7d") return 7;
  if (period === "30d") return 30;
  if (period === "90d") return 90;
  return null;
}

export function withinPeriod(daysAgo: number | null | undefined, period: PeriodKey): boolean {
  if (period === "all") return true;
  if (daysAgo === null || daysAgo === undefined) return false;
  const max = periodMaxDays(period);
  return max === null || daysAgo <= max;
}

export function parseLeadingNumber(value: string): number {
  const match = value.match(/\d+/);
  return match ? Number(match[0]) : 0;
}

export const ANALYTICS_PERIOD_FACTOR: Record<PeriodKey, number> = {
  "7d": 0.32,
  "30d": 1,
  "90d": 2.35,
  all: 3.4,
};

