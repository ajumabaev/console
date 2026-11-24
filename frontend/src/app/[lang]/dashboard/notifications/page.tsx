import type { Metadata } from "next";

import { DashboardNotificationsPageClient } from "@/components/dashboard/dashboard-dynamic-pages";
import { getNotificationsPanelCopy } from "@/content/dashboard/notifications";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const copy = getNotificationsPanelCopy(lang);
  return { title: copy.title };
}

export default function DashboardNotificationsPage() {
  return <DashboardNotificationsPageClient />;
}