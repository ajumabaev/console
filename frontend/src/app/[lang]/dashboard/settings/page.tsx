import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SettingsView } from "@/components/dashboard/settings-view";
import { getSettingsPageCopy } from "@/content/dashboard/settings";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return dashboardPageMetadata(lang, "settings");
}

export default async function DashboardSettingsPage({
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
    <SettingsView
      copy={getSettingsPageCopy(lang)}
      locale={lang}
      initialTab={initialTab}
    />
  );
}
