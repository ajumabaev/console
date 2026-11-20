import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CustomerEditView } from "@/components/dashboard/customer-edit-view";
import { getCustomerEditCopy } from "@/content/dashboard/customer-edit";
import { dashboardPageMetadata } from "@/lib/dashboard-metadata";
import { isLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const copy = getCustomerEditCopy(lang);
  const base = dashboardPageMetadata(lang, "customers");
  return {
    ...base,
    title: copy.title,
  };
}

export default async function DashboardCustomerEditPage({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();

  const customerId = Number(id);
  if (!Number.isInteger(customerId) || customerId <= 0) notFound();

  return (
    <CustomerEditView
      copy={getCustomerEditCopy(lang)}
      customerId={customerId}
      locale={lang}
    />
  );
}
