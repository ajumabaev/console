import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ProductEditView } from "@/components/dashboard/product-edit-view";
import { getProductEditCopy } from "@/content/dashboard/product-edit";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const copy = getProductEditCopy(lang);
  const base = dashboardPageMetadata(lang, "products");
  return {
    ...base,
    title: copy.title,
  };
}

export default async function DashboardProductEditPage({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();

  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) notFound();

  return (
    <ProductEditView
      copy={getProductEditCopy(lang)}
      productId={productId}
    />
  );
}
