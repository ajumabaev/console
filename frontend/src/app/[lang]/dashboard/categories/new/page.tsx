import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CategoryCreateView } from "@/components/dashboard/category-create-view";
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
  return {
    ...base,
    title: copy.title,
  };
}

export default async function DashboardCategoryCreatePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return <CategoryCreateView copy={getCategoryCreateCopy(lang)} />;
}
