import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { StatusPage } from "@/components/status/status-page";
import { getLandingContent } from "@/content/landing";
import {
  getStatusCopy,
  isStatusKind,
  type StatusKind,
} from "@/content/status/messages";
import { isLocale } from "@/lib/locale";

type PageParams = { lang: string; kind: string };

function statusTitle(kind: StatusKind, lang: "en" | "ru" | "uz"): string {
  const copy = getStatusCopy(lang);
  if (kind === "maintenance") return copy.maintenance.title;
  if (kind === "blocked") return copy.blocked.title;
  if (kind === "frozen") return copy.frozen.title;
  if (kind === "offline") return copy.offline.title;
  if (kind === "fatal") return copy.fatal.title;
  if (kind === "not_found") return copy.not_found.title;
  return copy.session_expired.title;
}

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
    title: `${statusTitle(kind, lang)} · StoreBox`,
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
