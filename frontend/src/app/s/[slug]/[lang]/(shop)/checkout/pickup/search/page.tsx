import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PickupSearchPageClient } from "@/market/components/checkout/search-param-views";
import { dictionaries } from "@/market/lib/i18n";
import { isLocale } from "@/market/lib/i18n/locale";
import { languageAlternates } from "@/market/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return {
    title: dictionaries[lang].pickupSearchTitle,
    robots: { index: false, follow: false },
    alternates: {
      canonical: `/${lang}/checkout/pickup/search`,
      languages: languageAlternates("/checkout/pickup/search"),
    },
  };
}

export default async function CheckoutPickupSearchPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <PickupSearchPageClient />;
}
