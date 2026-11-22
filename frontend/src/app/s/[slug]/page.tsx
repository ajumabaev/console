import { redirect } from "next/navigation";

import { DEFAULT_LOCALE } from "@/market/lib/i18n/locale";
import { storefrontHref } from "@/market/lib/store-slug";

export const dynamic = "force-dynamic";

type PageParams = { slug: string };

/** `/s/{slug}` → `/s/{slug}/{defaultLang}` */
export default async function StorefrontSlugIndexPage({
  params,
}: {
  params: Promise<PageParams>;
}) {
  const { slug } = await params;
  redirect(storefrontHref(slug, DEFAULT_LOCALE, "/"));
}
