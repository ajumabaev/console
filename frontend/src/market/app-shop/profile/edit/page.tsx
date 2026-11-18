import { notFound, redirect } from "next/navigation";

import { isLocale } from "@/market/lib/i18n/locale";

export default async function ProfileEditRedirectPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  redirect(`/${lang}/settings`);
}
