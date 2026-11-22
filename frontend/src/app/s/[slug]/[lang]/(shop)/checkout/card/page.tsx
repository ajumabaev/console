import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { CardTransferView } from "@/market/components/checkout/card-transfer-view";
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
    title: dictionaries[lang].cardTransferTitle,
    robots: { index: false, follow: false },
    alternates: {
      canonical: `/${lang}/checkout/card`,
      languages: languageAlternates("/checkout/card"),
    },
  };
}

export default async function CardTransferPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <Suspense fallback={null}>
      <CardTransferView />
    </Suspense>
  );
}