import { notFound } from "next/navigation";

import { LandingPage } from "@/components/landing/landing-page";
import { getLandingContent } from "@/content/landing";
import { isLocale } from "@/lib/locale";

export default async function LocaleHomePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return <LandingPage content={getLandingContent(lang)} locale={lang} />;
}
