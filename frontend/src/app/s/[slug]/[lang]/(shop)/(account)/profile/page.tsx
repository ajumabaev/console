import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { dictionaries } from "@/market/lib/i18n";
import { isLocale } from "@/market/lib/i18n/locale";
import { languageAlternates } from "@/market/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return {
    title: dictionaries[lang].accountTitle,
    robots: { index: false, follow: false },
    alternates: {
      canonical: `/${lang}/profile`,
      languages: languageAlternates("/profile"),
    },
  };
}

/** Hub UI lives in AccountFrame; desktop redirects to /orders. */
export default async function ProfilePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return null;
}
