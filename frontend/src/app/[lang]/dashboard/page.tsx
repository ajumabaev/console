import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { OverviewView } from "@/components/dashboard/overview-view";
import { getDashboardCopy } from "@/content/dashboard/messages";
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

export default async function DashboardOverviewPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const copy = getDashboardCopy(lang);

  return <OverviewView copy={copy} locale={lang} />;
}
