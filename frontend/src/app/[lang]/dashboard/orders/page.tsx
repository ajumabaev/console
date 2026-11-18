import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { OrdersView } from "@/components/dashboard/orders-view";
import { getOrdersPageCopy } from "@/content/dashboard/orders";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return dashboardPageMetadata(lang, "orders");
}

export default async function DashboardOrdersPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return <OrdersView copy={getOrdersPageCopy(lang)} locale={lang} />;
}
