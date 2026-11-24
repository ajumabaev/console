import type { Metadata } from "next";

import { DashboardProductEditPageClient } from "@/components/dashboard/dashboard-dynamic-pages";
import { getProductEditCopy } from "@/content/dashboard/product-edit";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const copy = getProductEditCopy(lang);
  const base = dashboardPageMetadata(lang, "products");
  return { ...base, title: copy.title };
}

export default function DashboardProductEditPage() {
  return <DashboardProductEditPageClient />;
}