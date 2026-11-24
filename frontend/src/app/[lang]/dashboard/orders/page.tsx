import type { Metadata } from "next";
import { DashboardRoutePage } from "@/components/dashboard/dashboard-route-page";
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

export default function DashboardOrdersPage() {
  return (
    <DashboardRoutePage>
      {(locale) => <OrdersView copy={getOrdersPageCopy(locale)} locale={locale} />}
    </DashboardRoutePage>
  );
}