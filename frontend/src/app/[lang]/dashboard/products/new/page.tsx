import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ProductCreateView } from "@/components/dashboard/product-create-view";
import { getProductCreateCopy } from "@/content/dashboard/product-create";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const copy = getProductCreateCopy(lang);
  const base = dashboardPageMetadata(lang, "products");
  return {
    ...base,
    title: copy.title,
  };
}

export default async function DashboardProductCreatePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return <ProductCreateView copy={getProductCreateCopy(lang)} />;
}
