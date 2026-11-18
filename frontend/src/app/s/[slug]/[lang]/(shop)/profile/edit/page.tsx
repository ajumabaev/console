import { notFound, redirect } from "next/navigation";

import { isLocale } from "@/market/lib/i18n/locale";
import { storefrontHref } from "@/market/lib/store-slug";

export default async function ProfileEditRedirectPage({
  params,
}: {
  params: Promise<{ slug: string; lang: string }>;
}) {
  const { slug, lang } = await params;
  if (!isLocale(lang)) notFound();
  redirect(storefrontHref(slug, lang, "/settings"));
}
