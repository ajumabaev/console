"use client";

import { StatusPage } from "@/market/components/status-page";
import { useClientLocale } from "@/market/lib/use-client-locale";

/** Shop-scoped 404 — market status UI (not StoreBox platform pages). */
export default function ShopNotFoundPage() {
  const { locale, ready } = useClientLocale();
  return <StatusPage kind="not_found" locale={ready ? locale : "en"} />;
}
