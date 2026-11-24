import type { Metadata } from "next";
import { Suspense } from "react";

import { DashboardSettingsPageClient } from "@/components/dashboard/dashboard-dynamic-pages";
import { DashboardPageSkeleton } from "@/components/ui/skeleton";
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

export default function DashboardSettingsPage() {
  return (
    <Suspense fallback={<DashboardPageSkeleton label="Loading settings" />}>
      <DashboardSettingsPageClient />
    </Suspense>
  );
}