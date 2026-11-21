import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DeliveryAddressPickerView } from "@/market/components/checkout/delivery-address-picker-view";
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
    title: dictionaries[lang].deliverySelectTitle,
    robots: { index: false, follow: false },
    alternates: {
      canonical: `/${lang}/checkout/delivery`,
      languages: languageAlternates("/checkout/delivery"),
    },
  };
}

export default async function CheckoutDeliveryPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <DeliveryAddressPickerView />;
}
