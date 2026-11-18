import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CategoryEditView } from "@/components/dashboard/category-edit-view";
import { getCategoryEditCopy } from "@/content/dashboard/category-edit";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const copy = getCategoryEditCopy(lang);
  const base = dashboardPageMetadata(lang, "categories");
  return {
    ...base,
    title: copy.title,
  };
}

export default async function DashboardCategoryEditPage({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();

  const categoryId = Number(id);
  if (!Number.isInteger(categoryId) || categoryId <= 0) notFound();

  return (
    <CategoryEditView
      copy={getCategoryEditCopy(lang)}
      categoryId={categoryId}
    />
  );
}
