import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ProfileEditView } from "@/market/components/profile/profile-edit-view";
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
    title: dictionaries[lang].settings,
    robots: { index: false, follow: false },
    alternates: {
      canonical: `/${lang}/settings`,
      languages: languageAlternates("/settings"),
    },
  };
}

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <ProfileEditView />;
}
