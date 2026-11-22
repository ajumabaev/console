import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { isLocale } from "@/market/lib/i18n/locale";

export const dynamic = "force-dynamic";

export default async function StoreLangLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string; lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return children;
}
