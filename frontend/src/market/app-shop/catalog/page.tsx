import { redirect } from "next/navigation";

import { isLocale } from "@/market/lib/i18n/locale";

export const dynamic = "force-dynamic";

/** Catalog index removed — categories live on home. */
export default async function CatalogPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  redirect(isLocale(lang) ? `/${lang}` : "/en");
}
