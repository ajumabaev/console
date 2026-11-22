import { formatDecimal } from "@/market/lib/numbers";
import { dictionaries, type Locale } from "@/market/lib/i18n";

export type FxRates = {
  usd_uzs: number;
  usd_eur: number;
};

export function formatAmount(
  value: string | number | undefined | null,
  maximumFractionDigits = 2,
): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return "0";
  return formatDecimal(n, maximumFractionDigits);
}

/** Convert a USD catalog/cart amount into the display currency. */
export function convertFromUsd(
  amountUsd: string | number | undefined | null,
  currency = "USD",
  rates?: FxRates | null,
): number {
  const usd = Number(amountUsd ?? 0);
  if (!Number.isFinite(usd)) return 0;
  const code = (currency || "USD").toUpperCase();
  if (code === "USD" || !rates) return usd;
  if (code === "UZS") {
    const rate = Number(rates.usd_uzs);
    return Number.isFinite(rate) ? usd * rate : usd;
  }
  if (code === "EUR") {
    const rate = Number(rates.usd_eur);
    return Number.isFinite(rate) ? usd * rate : usd;
  }
  return usd;
}

function currencyUnitLabel(code: string, locale: Locale = "en"): string {
  const t = dictionaries[locale] || dictionaries.en;
  if (code === "UZS") return t.currencyUnitUzs || "soʻm";
  return code;
}

/**
 * Format money for UI.
 * When ``rates`` is provided and ``currency`` is not USD, ``value`` is treated as USD and converted.
 * Order totals that are already in the order currency should pass rates=null/omit conversion
 * by calling with currency matching the amount (and rates undefined for non-USD stored totals).
 */
export function formatMoney(
  value: string | number | undefined | null,
  currency = "USD",
  rates?: FxRates | null,
  locale: Locale = "en",
): string {
  const code = (currency || "USD").toUpperCase();
  const amountValue = rates ? convertFromUsd(value, code, rates) : Number(value ?? 0);
  const digits = code === "UZS" ? 0 : 2;
  const amount = formatAmount(amountValue, digits);
  if (code === "USD") return `$${amount}`;
  if (code === "EUR") return `€${amount}`;
  if (code === "UZS") return `${amount} ${currencyUnitLabel(code, locale)}`;
  return `${amount} ${code}`;
}

/** Format a USD amount into the shopper display currency (always converts when rates exist). */
export function formatUsdMoney(
  amountUsd: string | number | undefined | null,
  currency = "USD",
  rates?: FxRates | null,
  locale: Locale = "en",
): string {
  return formatMoney(amountUsd, currency, rates ?? undefined, locale);
}

/** Format a store-native catalog/cart amount (no FX conversion). */
export function formatStoreMoney(
  amount: string | number | undefined | null,
  currency: string,
  locale: Locale = "en",
): string {
  return formatMoney(amount, currency, undefined, locale);
}
