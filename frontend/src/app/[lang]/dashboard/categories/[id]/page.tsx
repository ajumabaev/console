import type { Metadata } from "next";

import { DashboardCategoryEditPageClient } from "@/components/dashboard/dashboard-dynamic-pages";
import { getCategoryEditCopy } from "@/content/dashboard/category-edit";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const copy = getCategoryEditCopy(lang);
  const base = dashboardPageMetadata(lang, "categories");
  return { ...base, title: copy.title };
}

export default function DashboardCategoryEditPage() {
  return <DashboardCategoryEditPageClient />;
}