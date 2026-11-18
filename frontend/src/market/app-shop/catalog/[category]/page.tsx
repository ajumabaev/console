"use client";

import { useParams } from "next/navigation";

import { CatalogPageClient } from "@/market/components/catalog/catalog-page-client";

export default function CatalogCategoryPage() {
  const params = useParams<{ category?: string }>();
  const category = (params?.category || "").trim();
  return <CatalogPageClient categorySlug={category || null} />;
}
