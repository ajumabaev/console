import type { Metadata } from "next";

import {
  getDashboardCopy,
  type DashboardNavKey,
} from "@/content/dashboard/messages";
import type { Locale } from "@/types/landing";

/** Private dashboard document meta: title/description only, no SEO/GEO signals. */
export function dashboardPageMetadata(
  locale: Locale,
  page: DashboardNavKey,
): Metadata {
  const copy = getDashboardCopy(locale);
  return {
    title: copy.pageTitles[page],
    description: copy.pageDescriptions[page],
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
