import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { isLocale } from "@/market/lib/i18n/locale";

/**
 * Store routes are prerendered on demand (ISR) and cached, so soft navigations and
 * prefetch get a ready RSC payload instead of a per-request server render.
 * Pages here must not read cookies()/headers()/searchParams on the server.
 */
export function generateStaticParams() {
  return [];
}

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
