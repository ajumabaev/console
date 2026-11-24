import type { Metadata } from "next";

import { DashboardCustomerEditPageClient } from "@/components/dashboard/dashboard-dynamic-pages";
import { getCustomerEditCopy } from "@/content/dashboard/customer-edit";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const copy = getCustomerEditCopy(lang);
  const base = dashboardPageMetadata(lang, "customers");
  return { ...base, title: copy.title };
}

export default function DashboardCustomerEditPage() {
  return <DashboardCustomerEditPageClient />;
}