import { SearchView } from "@/market/components/search/search-view";
import { isLocale, type Locale } from "@/market/lib/i18n/locale";
import { loadSearch } from "@/market/lib/search";

export async function SearchScreen({
  lang,
  query,
}: {
  lang: string;
  query?: string;
}) {
  const locale: Locale = isLocale(lang) ? lang : "en";
  const q = (query || "").trim();
  const data = await loadSearch(locale, q);

  return (
    <SearchView
      initialQuery={q}
      categories={data.categories}
      currency={data.currency}
      initial={data.products}
      meta={data.meta}
    />
  );
}
