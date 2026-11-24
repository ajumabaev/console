import type { Metadata } from "next";

import { DashboardOrderDetailPageClient } from "@/components/dashboard/dashboard-dynamic-pages";
import { getOrderDetailCopy } from "@/content/dashboard/order-detail";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const copy = getOrderDetailCopy(lang);
  const base = dashboardPageMetadata(lang, "orders");
  return { ...base, title: copy.title };
}

export default function DashboardOrderDetailPage() {
  return <DashboardOrderDetailPageClient />;
}