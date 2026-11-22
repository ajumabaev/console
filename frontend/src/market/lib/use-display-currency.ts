"use client";

import { useEffect } from "react";

import { useSiteConfig } from "@/market/components/site-config-provider";
import { resolveDisplayCurrency, writeStoredCurrency } from "@/market/lib/currency-preference";
import { formatStoreMoney, formatUsdMoney } from "@/market/lib/format";
import { useClientLocale } from "@/market/lib/use-client-locale";

/** Shopper display currency (UZS-only) + store-native money formatting. */
export function useDisplayCurrency(): {
  currency: string;
  rates: ReturnType<typeof useSiteConfig>["rates"];
  /** Format store-native amounts (catalog/cart) — no USD→UZS conversion. */
  formatPrice: (amount: string | number | undefined | null, amountCurrency?: string) => string;
  /** @deprecated Legacy name — same as formatPrice when API returns store money. */
  formatUsd: (amountUsd: string | number | undefined | null) => string;
} {
  const { locale } = useClientLocale();
  const { rates, defaultCurrency } = useSiteConfig();
  const currency = resolveDisplayCurrency();

  useEffect(() => {
    writeStoredCurrency(currency);
  }, [currency]);

  const formatPrice = (amount: string | number | undefined | null, amountCurrency?: string) =>
    formatStoreMoney(amount, amountCurrency || defaultCurrency || currency, locale);

  return {
    currency,
    rates,
    formatPrice,
    formatUsd: (amountUsd) => formatUsdMoney(amountUsd, currency, undefined, locale),
  };
}

/** Preferred hook name for catalog/cart/checkout price rendering. */
export function useStoreMoney() {
  const { currency, formatPrice } = useDisplayCurrency();
  return { currency, formatPrice };
}
