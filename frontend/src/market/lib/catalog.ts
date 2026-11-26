export type MediaPayload = {
  id?: string;
  url: string;
  kind?: string;
  width?: number | null;
  height?: number | null;
  alt?: string;
  /** Pre-generated R2/CDN widths from the backend (96, 192, 384, 1080). */
  variants?: Record<string, string>;
} | null;

export type NavCategory = {
  slug: string;
  kind: string;
  name: string;
  image?: MediaPayload;
  children: { slug: string; name: string }[];
};

export type CatalogNav = {
  categories: NavCategory[];
  brands?: { slug: string; name: string }[];
  collections?: { slug: string; name: string }[];
};

export type BannerPayload = {
  slug?: string;
  placement: string;
  link_url?: string;
  media: MediaPayload;
  title: string;
  subtitle?: string;
  cta_label?: string;
};

export type ProductCard = {
  id?: number;
  slug: string;
  sku?: string;
  kind?: string;
  name: string;
  subtitle?: string;
  brand?: { slug: string; name: string } | null;
  category?: { slug: string; name: string } | null;
  cover: MediaPayload;
  /** Store-native list price (UZS on prod). */
  price?: string | null;
  currency?: string;
  /** Legacy alias — same numeric value as `price`, not USD. */
  price_from_usd: string | null;
  in_stock?: boolean;
  is_featured?: boolean;
};

export type ProductVariant = {
  id: number;
  sku: string;
  options: Record<string, string | boolean | number>;
  price?: string;
  price_usd: string;
  compare_at_usd?: string | null;
  available: number;
  is_active?: boolean;
};

export type OptionDef = {
  slug: string;
  label: string;
  labels?: Record<string, string>;
  value_type: "text" | "boolean" | "choice" | "number" | "color" | string;
  choices?: Array<
    string | { value: string; label?: string; labels?: Record<string, string> }
  >;
  choices_use_labels?: boolean;
  unit?: string;
};

export type ProductImage = {
  id?: string;
  url?: string;
  kind?: string;
  width?: number | null;
  height?: number | null;
  alt?: string;
  variants?: Record<string, string>;
};

export type ProductDetail = ProductCard & {
  description: string;
  care: string;
  ingredients: string;
  variants: ProductVariant[];
  option_defs?: OptionDef[];
  images: ProductImage[];
  collections?: { slug: string; name: string }[];
};

export type ProductList = {
  items: ProductCard[];
  page: number;
  page_size: number;
  total: number;
};

export type PublicConfig = {
  store_name?: string;
  locale: string;
  locales?: string[];
  default_currency: string;
  currencies?: string[];
  usd_uzs_rate?: string | number;
  usd_eur_rate?: string | number;
  maintenance: boolean;
  /** Store lifecycle: active | frozen | maintenance — market status pages only. */
  store_status?: "active" | "frozen" | "maintenance" | string;
  telegram_bot_username?: string;
  /** Public news channel for the home subscribe ActionSheet. */
  community_url?: string | null;
  yandex_maps_api_key?: string;
  /** Server has Geosuggest + Geocoder keys (not Maps JS). */
  yandex_places_configured?: boolean;
  copy: Record<string, string>;
  google_login?: boolean;
  apple_login?: boolean;
  email_login?: boolean;
  phone_login?: boolean;
  google_client_id?: string;
  apple_client_id?: string;
  payment_methods?: Array<{
    id: "card" | "click" | "payme" | string;
    available: boolean;
    degraded?: boolean;
  }>;
};

export function authFlagsFromConfig(config: PublicConfig | null | undefined) {
  return {
    googleLogin: Boolean(config?.google_login),
    appleLogin: Boolean(config?.apple_login),
    emailLogin: Boolean(config?.email_login),
    phoneLogin: Boolean(config?.phone_login),
    googleClientId: config?.google_client_id?.trim() || "",
    appleClientId: config?.apple_client_id?.trim() || "",
  };
}

export function fxRatesFromConfig(config: PublicConfig | null | undefined) {
  const uzs = Number(config?.usd_uzs_rate ?? 12500);
  const eur = Number(config?.usd_eur_rate ?? 0.92);
  return {
    usd_uzs: Number.isFinite(uzs) && uzs > 0 ? uzs : 12500,
    usd_eur: Number.isFinite(eur) && eur > 0 ? eur : 0.92,
  };
}

export const HOME_CATEGORY_SLUGS = ["clothing", "bags", "accessories", "fragrance"] as const;

export function mediaUrl(asset: MediaPayload | undefined, fallback = ""): string {
  const url = asset?.url?.trim();
  if (url) return url;
  return fallback;
}
