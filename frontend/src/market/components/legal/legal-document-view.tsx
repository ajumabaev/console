import { LegalPage } from "@/market/components/legal/legal-page";
import { LegalSections } from "@/market/components/legal/legal-sections";
import { dictionaries } from "@/market/lib/i18n";
import type { Locale } from "@/market/lib/i18n/locale";
import { getLegalDoc } from "@/market/lib/legal";

const RELATED: Record<"terms" | "privacy" | "cookies", { href: string; key: "termsOfUse" | "privacyPolicy" | "cookies" }[]> = {
  terms: [
    { href: "/privacy", key: "privacyPolicy" },
    { href: "/cookies", key: "cookies" },
  ],
  privacy: [
    { href: "/cookies", key: "cookies" },
    { href: "/terms", key: "termsOfUse" },
  ],
  cookies: [
    { href: "/privacy", key: "privacyPolicy" },
    { href: "/terms", key: "termsOfUse" },
  ],
};

export function LegalDocumentView({
  locale,
  kind,
}: {
  locale: Locale;
  kind: "terms" | "privacy" | "cookies";
}) {
  const t = dictionaries[locale];
  const doc = getLegalDoc(locale, kind);
  const title = kind === "terms" ? t.termsOfUse : kind === "privacy" ? t.privacyPolicy : t.cookies;

  return (
    <LegalPage
      locale={locale}
      eyebrow={t.legalNotice}
      title={title}
      intro={doc.intro}
      updated={doc.updated}
      related={RELATED[kind].map((item) => ({ href: item.href, label: t[item.key] }))}
    >
      <LegalSections sections={doc.sections} />
    </LegalPage>
  );
}
