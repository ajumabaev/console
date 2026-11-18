"use client";

import { Suspense } from "react";

import { SearchPageClient } from "@/market/components/search/search-page-client";
import { SearchPageLoading } from "@/market/components/search/search-page-loading";

export default function SearchPage() {
  return (
    <Suspense fallback={<SearchPageLoading />}>
      <SearchPageClient />
    </Suspense>
  );
}
