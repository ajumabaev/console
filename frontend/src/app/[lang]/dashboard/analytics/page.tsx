import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AnalyticsView } from "@/components/dashboard/analytics-view";
import { getAnalyticsPageCopy } from "@/content/dashboard/analytics";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return dashboardPageMetadata(lang, "analytics");
}

export default async function DashboardAnalyticsPage({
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
    <AnalyticsView
      copy={getAnalyticsPageCopy(lang)}
      locale={lang}
      initialTab={initialTab}
    />
  );
}
