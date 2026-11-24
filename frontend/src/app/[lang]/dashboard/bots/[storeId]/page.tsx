import type { Metadata } from "next";

import { DashboardPlatformBotDetailPageClient } from "@/components/dashboard/dashboard-dynamic-pages";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return dashboardPageMetadata(lang, "bots");
}

export default function DashboardPlatformBotDetailPage() {
  return <DashboardPlatformBotDetailPageClient />;
}