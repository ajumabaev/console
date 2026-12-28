import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { StatusPage } from "@/components/status/status-page";
import { getLandingContent } from "@/content/landing";
import { isStatusKind } from "@/content/status/messages";
import { isLocale } from "@/lib/locale";

type PageParams = { lang: string; kind: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<PageParams>;
}): Promise<Metadata> {
  const { lang, kind } = await params;
  if (!isLocale(lang) || !isStatusKind(kind)) {
    return { robots: { index: false, follow: false } };
  }
  return {
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: {
        index: false,
        follow: false,
        noimageindex: true,
      },
    },
  };
}

export default async function StatusKindPage({
  params,
}: {
  params: Promise<PageParams>;
}) {
  const { lang, kind } = await params;
  if (!isLocale(lang) || !isStatusKind(kind)) notFound();

  const logoAlt = getLandingContent(lang).header.logoAlt;

  return <StatusPage kind={kind} locale={lang} logoAlt={logoAlt} />;
}
