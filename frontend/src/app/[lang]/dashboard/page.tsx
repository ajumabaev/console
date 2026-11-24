import type { Metadata } from "next";
import { DashboardRoutePage } from "@/components/dashboard/dashboard-route-page";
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

export default function DashboardOverviewPage() {
  return (
    <DashboardRoutePage>
      {(locale) => <OverviewView copy={getDashboardCopy(locale)} locale={locale} />}
    </DashboardRoutePage>
  );
}