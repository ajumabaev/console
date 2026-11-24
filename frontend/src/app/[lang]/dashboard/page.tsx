import type { Metadata } from "next";

import { DashboardOverviewPageClient } from "@/components/dashboard/dashboard-dynamic-pages";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return dashboardPageMetadata(lang, "home");
}

export default function DashboardOverviewPage() {
  return <DashboardOverviewPageClient />;
}