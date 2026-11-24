import type { Metadata } from "next";

import { DashboardRoutePage } from "@/components/dashboard/dashboard-route-page";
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

export default function DashboardBotsPage() {
  return (
    <DashboardRoutePage>
      {(locale) => <PlatformBotsView locale={locale} />}
    </DashboardRoutePage>
  );
}