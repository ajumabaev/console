import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CartView } from "@/market/components/cart/cart-view";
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
    title: dictionaries[lang].cart,
    alternates: {
      canonical: `/${lang}/cart`,
      languages: languageAlternates("/cart"),
    },
  };
}

export default async function CartPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <CartView />;
}
