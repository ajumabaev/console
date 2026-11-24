import type { Metadata } from "next";

import { DashboardRoutePage } from "@/components/dashboard/dashboard-route-page";
import { PlatformStoresView } from "@/components/dashboard/platform-stores-view";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return dashboardPageMetadata(lang, "stores");
}

export default function DashboardStoresPage() {
  return (
    <DashboardRoutePage>
      {(locale) => <PlatformStoresView locale={locale} />}
    </DashboardRoutePage>
  );
}