import type { Metadata } from "next";

import { DashboardCategoryCreatePageClient } from "@/components/dashboard/dashboard-dynamic-pages";
import { getCategoryCreateCopy } from "@/content/dashboard/category-create";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const copy = getCategoryCreateCopy(lang);
  const base = dashboardPageMetadata(lang, "categories");
  return { ...base, title: copy.title };
}

export default function DashboardCategoryCreatePage() {
  return <DashboardCategoryCreatePageClient />;
}