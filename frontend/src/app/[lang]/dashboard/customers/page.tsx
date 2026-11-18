import type { Metadata } from "next";
import { notFound } from "next/navigation";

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

export default async function DashboardCustomersPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return <CustomersView copy={getCustomersPageCopy(lang)} locale={lang} />;
}
