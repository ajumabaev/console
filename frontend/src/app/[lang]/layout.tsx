import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { SetHtmlLang } from "@/components/providers/set-html-lang";
import { LOCALES, isLocale } from "@/lib/locale";

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export default async function LangLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return (
    <>
      <SetHtmlLang locale={lang} />
      {children}
    </>
  );
}
