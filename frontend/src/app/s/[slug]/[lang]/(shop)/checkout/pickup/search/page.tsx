import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PickupSearchView } from "@/market/components/checkout/pickup-search-view";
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
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { q } = await searchParams;
  return <PickupSearchView initialQuery={(q || "").trim()} />;
}
