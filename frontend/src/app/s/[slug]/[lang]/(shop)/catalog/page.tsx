import { redirect } from "next/navigation";

import { DEFAULT_LOCALE, isLocale } from "@/market/lib/i18n/locale";
import { storefrontHref } from "@/market/lib/store-slug";

export const dynamic = "force-dynamic";

/** Catalog index removed — categories live on home. */
export default async function CatalogPage({
  params,
}: {
  params: Promise<{ slug: string; lang: string }>;
}) {
  const { slug, lang } = await params;
  const locale = isLocale(lang) ? lang : DEFAULT_LOCALE;
  redirect(storefrontHref(slug, locale, "/"));
}
