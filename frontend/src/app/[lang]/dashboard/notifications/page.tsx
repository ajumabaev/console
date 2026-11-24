import type { Metadata } from "next";

import { DashboardRoutePage } from "@/components/dashboard/dashboard-route-page";
import { NotificationsPageView } from "@/components/dashboard/notifications-page-view";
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
  return (
    <DashboardRoutePage>
      {(locale) => <NotificationsPageView locale={locale} />}
    </DashboardRoutePage>
  );
}