"use client";

import { useEffect, useRef } from "react";

import { useAuth } from "@/market/components/auth/auth-provider";
import { useCart } from "@/market/components/cart/cart-provider";
import { writeStoredCurrency } from "@/market/lib/currency-preference";

/** Keep local display currency + cart aligned to UZS. */
export function CurrencyCartSync() {
  const { user } = useAuth();
  const { refresh } = useCart();
  const preferred = (user?.preferred_currency || "UZS").toUpperCase();
  const prev = useRef(preferred);

  useEffect(() => {
    writeStoredCurrency("UZS");
    if (prev.current && prev.current !== preferred) {
      void refresh().catch(() => undefined);
    }
    prev.current = preferred;
  }, [preferred, refresh]);

  return null;
}
