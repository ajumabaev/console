import type { Metadata } from "next";

import { DashboardRoutePage } from "@/components/dashboard/dashboard-route-page";
import { ProductsView } from "@/components/dashboard/products-view";
import { getProductsPageCopy } from "@/content/dashboard/products";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return dashboardPageMetadata(lang, "products");
}

export default function DashboardProductsPage() {
  return (
    <DashboardRoutePage>
      {(locale) => <ProductsView copy={getProductsPageCopy(locale)} locale={locale} />}
    </DashboardRoutePage>
  );
}