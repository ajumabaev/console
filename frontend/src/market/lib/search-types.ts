export type SearchSort = "newest" | "price_asc" | "price_desc";

export const TRENDING_KEYS = ["wallet", "speedy", "neverfull", "pochette", "crossbody"] as const;
export type TrendingKey = (typeof TRENDING_KEYS)[number];

export const TRENDING_I18N: Record<TrendingKey, { label: string; prompt: string }> = {
  wallet: { label: "trendWallet", prompt: "searchRecWallet" },
  speedy: { label: "trendSpeedy", prompt: "searchRecSpeedy" },
  neverfull: { label: "trendNeverfull", prompt: "searchRecNeverfull" },
  pochette: { label: "trendPochette", prompt: "searchRecPochette" },
  crossbody: { label: "trendCrossbody", prompt: "searchRecCrossbody" },
};

export type SearchMeta = {
  trending: string[];
  colors: string[];
  /** Display names for color values (hex → "Gold", etc.). */
  color_labels?: Record<string, string>;
  sizes: string[];
  options?: Record<string, string[]>;
};

export type SearchPageData = {
  categories: import("@/market/lib/catalog").NavCategory[];
  products: import("@/market/lib/catalog").ProductList;
  meta: SearchMeta;
  currency: string;
};