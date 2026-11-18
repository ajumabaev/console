import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CategoriesView } from "@/components/dashboard/categories-view";
import { getCategoriesPageCopy } from "@/content/dashboard/categories";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return dashboardPageMetadata(lang, "categories");
}

export default async function DashboardCategoriesPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return <CategoriesView copy={getCategoriesPageCopy(lang)} locale={lang} />;
}
