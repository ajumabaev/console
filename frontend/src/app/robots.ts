import type { MetadataRoute } from "next";

import { getLandingContent } from "@/content/landing";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getLandingContent("en").meta.siteUrl;
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/*/dashboard",
        "/*/dashboard/",
        "/*/dashboard/*",
        "/*/login",
        "/*/register",
        "/*/forgot-password",
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
