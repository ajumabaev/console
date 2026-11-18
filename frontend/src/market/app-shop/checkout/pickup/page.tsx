import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PickupPickerView } from "@/market/components/checkout/pickup-picker-view";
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
    title: dictionaries[lang].pickupSelectTitle,
    robots: { index: false, follow: false },
    alternates: {
      canonical: `/${lang}/checkout/pickup`,
      languages: languageAlternates("/checkout/pickup"),
    },
  };
}

export default async function CheckoutPickupPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <PickupPickerView />;
}
