import type { Metadata } from "next";

import { DashboardProductCreatePageClient } from "@/components/dashboard/dashboard-dynamic-pages";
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
  return { ...base, title: copy.title };
}

export default function DashboardProductCreatePage() {
  return <DashboardProductCreatePageClient />;
}