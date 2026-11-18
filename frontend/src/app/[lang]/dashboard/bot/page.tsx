import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BotView } from "@/components/dashboard/bot-view";
import { getBotPageCopy } from "@/content/dashboard/bot";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return dashboardPageMetadata(lang, "bot");
}

export default async function DashboardBotPage({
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
    <BotView copy={getBotPageCopy(lang)} locale={lang} initialTab={initialTab} />
  );
}
