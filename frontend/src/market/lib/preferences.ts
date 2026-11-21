/**
 * Device preference helpers (timezone / currency) — patterned after StarPay.
 * Locale for guests: sticky LS/cookie (TG → browser once).
 * Logged-in users: User.locale from the API is the source of truth (settings / account).
 * Display currency is UZS-only for the market storefront.
 */

export type AppCurrencyId = "USD" | "UZS" | "EUR";

const PLACEHOLDER_TIMEZONES = new Set([
  "",
  "UTC",
  "Etc/UTC",
  "GMT",
  "Etc/GMT",
  "Etc/GMT0",
  "Etc/GMT+0",
  "Etc/GMT-0",
  "Zulu",
  "UCT",
  "Universal",
  "Greenwich",
]);

export function isPlaceholderTimezone(name?: string | null): boolean {
  const tz = (name || "").trim();
  if (!tz) return true;
  if (PLACEHOLDER_TIMEZONES.has(tz)) return true;
  return tz.startsWith("Etc/GMT");
}

export function clientTimezone(): string {
  if (typeof Intl === "undefined") return "";
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
}

/** Market display currency is always UZS (admin catalog stays USD). */
export function detectPreferredCurrency(_timezoneName?: string | null): AppCurrencyId {
  return "UZS";
}

export function isKnownCurrency(value: string | null | undefined): value is AppCurrencyId {
  const v = (value || "").toUpperCase();
  return v === "USD" || v === "UZS" || v === "EUR";
}
