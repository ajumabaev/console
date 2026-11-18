import type { Metadata } from "next";
import { notFound } from "next/navigation";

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

export default async function DashboardProductsPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { tab } = await searchParams;
  const initialTab = Array.isArray(tab) ? tab[0] : tab;

  return (
    <ProductsView
      copy={getProductsPageCopy(lang)}
      locale={lang}
      initialTab={initialTab}
    />
  );
}
