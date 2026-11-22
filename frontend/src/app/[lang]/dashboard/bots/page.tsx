import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PlatformBotsView } from "@/components/dashboard/platform-bots-view";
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

export default async function DashboardBotsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <PlatformBotsView locale={lang} />;
}