import { notFound, redirect } from "next/navigation";

import { isLocale } from "@/market/lib/i18n/locale";

export default async function LegacyOrderDetailRedirect({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}) {
  const { lang, id } = await params;
  if (!isLocale(lang) || !id.trim()) notFound();
  redirect(`/${lang}/orders/${id}`);
}
