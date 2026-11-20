import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { OrderDetailView } from "@/components/dashboard/order-detail-view";
import { getOrderDetailCopy } from "@/content/dashboard/order-detail";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const copy = getOrderDetailCopy(lang);
  const base = dashboardPageMetadata(lang, "orders");
  return {
    ...base,
    title: copy.title,
  };
}

export default async function DashboardOrderDetailPage({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();

  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) notFound();

  return (
    <OrderDetailView
      copy={getOrderDetailCopy(lang)}
      orderId={orderId}
      locale={lang}
    />
  );
}
