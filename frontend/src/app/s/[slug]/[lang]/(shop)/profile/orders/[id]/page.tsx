import { notFound, redirect } from "next/navigation";

import { isLocale } from "@/market/lib/i18n/locale";
import { storefrontHref } from "@/market/lib/store-slug";

export function generateStaticParams() {
  return [];
}

export default async function LegacyOrderDetailRedirect({
  params,
}: {
  params: Promise<{ slug: string; lang: string; id: string }>;
}) {
  const { slug, lang, id } = await params;
  if (!isLocale(lang) || !id.trim()) notFound();
  redirect(storefrontHref(slug, lang, `/orders/${id}`));
}
