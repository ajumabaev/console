import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DocumentPage } from "@/components/document/document-page";
import { DocumentSections } from "@/components/document/document-sections";
import { getLandingContent } from "@/content/landing";
import {
  DOCUMENT_SLUGS,
  getLegalBundle,
  getLegalDocument,
  getRelatedDocuments,
  isDocumentSlug,
} from "@/content/legal";
import { isLocale, languageAlternates, localizePath } from "@/lib/locale";

type PageParams = Promise<{ lang: string; doc: string }>;

export function generateStaticParams() {
  return DOCUMENT_SLUGS.flatMap((doc) =>
    (["en", "ru", "uz"] as const).map((lang) => ({ lang, doc })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: PageParams;
}): Promise<Metadata> {
  const { lang, doc } = await params;
  if (!isLocale(lang) || !isDocumentSlug(doc)) return {};

  const document = getLegalDocument(lang, doc);
  return {
    title: `${document.title} · StoreBox`,
    description: document.intro,
    alternates: {
      canonical: `/${lang}/${doc}`,
      languages: languageAlternates(`/${doc}`),
    },
  };
}

export default async function LegalDocumentRoute({
  params,
}: {
  params: PageParams;
}) {
  const { lang, doc } = await params;
  if (!isLocale(lang) || !isDocumentSlug(doc)) notFound();

  const bundle = getLegalBundle(lang);
  const document = getLegalDocument(lang, doc);
  const related = getRelatedDocuments(lang, doc).map((item) => ({
    href: localizePath(`/${item.slug}`, lang),
    label: item.title,
  }));

  return (
    <DocumentPage
      locale={lang}
      logoAlt={getLandingContent(lang).header.logoAlt}
      ui={bundle.ui}
      title={document.title}
      intro={document.intro}
      updated={document.updated}
      related={related}
    >
      <DocumentSections sections={document.sections} />
    </DocumentPage>
  );
}
