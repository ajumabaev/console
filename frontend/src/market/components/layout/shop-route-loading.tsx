"use client";

import { usePathname } from "next/navigation";

import {
  CartPageSkeleton,
  CheckoutPageSkeleton,
  HomePageSkeleton,
  ProductPageSkeleton,
} from "@/market/components/ui/skeleton";
import { stripLocale } from "@/market/lib/i18n/locale";

/** Route-aware stack loading — matches destination chrome. */
export function ShopRouteLoading() {
  const bare = stripLocale(usePathname() || "/");

  if (bare === "/cart") return <CartPageSkeleton />;
  if (bare.startsWith("/checkout")) return <CheckoutPageSkeleton />;
  if (bare.startsWith("/product/")) return <ProductPageSkeleton />;
  if (bare === "/" || bare.startsWith("/catalog")) return <HomePageSkeleton />;

  return <ProductPageSkeleton />;
}