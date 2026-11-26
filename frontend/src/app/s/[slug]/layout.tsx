import type { ReactNode } from "react";

type LayoutParams = { slug: string };

export function generateStaticParams() {
  return [];
}

/** Storefront root for `/s/{slug}` — StoreBox market UI under `[lang]/(shop)`. */
export default async function StorefrontSlugLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<LayoutParams>;
}) {
  await params;
  return children;
}
