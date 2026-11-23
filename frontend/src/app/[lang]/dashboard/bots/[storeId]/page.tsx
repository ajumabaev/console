import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PlatformBotDetailView } from "@/components/dashboard/platform-bot-detail-view";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; storeId: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return dashboardPageMetadata(lang, "bots");
}

export default async function DashboardPlatformBotDetailPage({
  params,
}: {
  params: Promise<{ lang: string; storeId: string }>;
}) {
  const { lang, storeId: storeIdRaw } = await params;
  if (!isLocale(lang)) notFound();

  const storeId = Number(storeIdRaw);
  if (!Number.isInteger(storeId) || storeId <= 0) notFound();

  return <PlatformBotDetailView locale={lang} storeId={storeId} />;
}