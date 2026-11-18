import type { MetadataRoute } from "next";

import { getLandingContent } from "@/content/landing";
import { DOCUMENT_SLUGS } from "@/content/legal";
import { LOCALES } from "@/lib/locale";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getLandingContent("en").meta.siteUrl;
  const now = new Date();

  const home = LOCALES.map((locale) => ({
    url: `${siteUrl}/${locale}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: locale === "en" ? 1 : 0.8,
  }));

  const docs = LOCALES.flatMap((locale) =>
    DOCUMENT_SLUGS.map((doc) => ({
      url: `${siteUrl}/${locale}/${doc}`,
      lastModified: now,
      changeFrequency: "yearly" as const,
      priority: 0.4,
    })),
  );

  return [...home, ...docs];
}
