export type PeriodKey = "7d" | "30d" | "90d" | "all";

export type ProductSortKey =
  | "newest"
  | "nameAsc"
  | "nameDesc"
  | "priceAsc"
  | "priceDesc"
  | "stockDesc";

export type CategorySortKey = "newest" | "nameAsc" | "nameDesc" | "productsDesc";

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
  "newest",
  "nameAsc",
  "nameDesc",
  "productsDesc",
];

/** Mock age in days for order rows (by id). */
export const ORDER_DAYS_AGO: Record<string, number> = {
  "12394930-0015": 1,
  "12394930-0014": 1,
  "12394930-0013": 2,
  "12394930-0012": 2,
  "12394930-0011": 3,
  "12394930-0010": 3,
  "12394930-0009": 12,
  "12394930-0008": 25,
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

function ymdInTimeZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function parseYmd(ymd: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

/** Calendar days between ISO timestamp and today in the given IANA zone. */
export function calendarDaysAgoInTimezone(
  iso: string | null | undefined,
  timeZone: string,
): number | null {
  if (!iso) return null;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return null;
  const tz = timeZone.trim() || "UTC";
  const eventDay = ymdInTimeZone(new Date(ts), tz);
  const today = ymdInTimeZone(new Date(), tz);
  const event = parseYmd(eventDay);
  const now = parseYmd(today);
  if (!event || !now) return null;
  const diff = Math.floor((now.getTime() - event.getTime()) / 86_400_000);
  return Math.max(0, diff);
}

export function withinPeriodInTimezone(
  iso: string | null | undefined,
  period: PeriodKey,
  timeZone: string,
): boolean {
  if (period === "all") return true;
  const daysAgo = calendarDaysAgoInTimezone(iso, timeZone);
  return withinPeriod(daysAgo, period);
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

