"use client";

import { useEffect } from "react";

import { useSiteConfig } from "@/market/components/site-config-provider";
import { resolveDisplayCurrency, writeStoredCurrency } from "@/market/lib/currency-preference";
import { formatUsdMoney } from "@/market/lib/format";
import { useClientLocale } from "@/market/lib/use-client-locale";

/** Shopper display currency (UZS-only) + FX rates for converting catalog/cart USD amounts. */
export function useDisplayCurrency(): {
  currency: string;
  rates: ReturnType<typeof useSiteConfig>["rates"];
  formatUsd: (amountUsd: string | number | undefined | null) => string;
} {
  const { locale } = useClientLocale();
  const { rates } = useSiteConfig();
  const currency = resolveDisplayCurrency();

  useEffect(() => {
    writeStoredCurrency(currency);
  }, [currency]);

  return {
    currency,
    rates,
    formatUsd: (amountUsd) => formatUsdMoney(amountUsd, currency, rates, locale),
  };
}
