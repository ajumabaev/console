import type { Metadata } from "next";

import { DashboardRoutePage } from "@/components/dashboard/dashboard-route-page";
import { CustomersView } from "@/components/dashboard/customers-view";
import { getCustomersPageCopy } from "@/content/dashboard/customers";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return dashboardPageMetadata(lang, "customers");
}

export default function DashboardCustomersPage() {
  return (
    <DashboardRoutePage>
      {(locale) => <CustomersView copy={getCustomersPageCopy(locale)} locale={locale} />}
    </DashboardRoutePage>
  );
}