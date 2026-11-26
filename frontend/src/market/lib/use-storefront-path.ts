"use client";

import { usePathname } from "next/navigation";

import { stripLocale } from "@/market/lib/i18n/locale";

/** Bare storefront path (`/cart`, `/product/x`, …) — always matches the URL bar. */
export function useStorefrontPath(): string {
  const pathname = usePathname();
  return stripLocale(pathname || "/");
}