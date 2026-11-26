import type { OptionDef, ProductDetail, ProductVariant } from "@/market/lib/catalog";

export type GalleryShot = {
  url: string;
  alt: string;
  variants?: Record<string, string>;
};

export type OptionSelection = Record<string, string>;
export type DisplayOption = {
  slug: string;
  label: string;
  labels?: Record<string, string>;
  value: string;
  value_label?: string;
  value_labels?: Record<string, string>;
};

export type OptionAxis = {
  slug: string;
  label: string;
  value_type: string;
};

export function productGallery(product: ProductDetail): GalleryShot[] {
  const seen = new Set<string>();
  const shots: GalleryShot[] = [];

  const push = (
    url?: string | null,
    alt?: string | null,
    variants?: Record<string, string> | null,
  ) => {
    const next = url?.trim();
    if (!next || seen.has(next)) return;
    seen.add(next);
    shots.push({
      url: next,
      alt: alt?.trim() || product.name,
      variants: variants ?? undefined,
    });
  };

  push(product.cover?.url, product.cover?.alt, product.cover?.variants);
  for (const image of product.images || []) {
    push(image.url, image.alt, image.variants);
  }

  return shots;
}

function uniquePreserve(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    const key = value.trim();
    if (!key) continue;
    const id = key.toLowerCase();
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(key);
  }
  return out;
}

export function variantOptionMap(variant: ProductVariant): OptionSelection {
  const raw = variant.options && typeof variant.options === "object" ? variant.options : {};
  const out: OptionSelection = {};
  for (const [slug, value] of Object.entries(raw)) {
    if (value === null || value === false || value === "") continue;
    out[slug] = value === true ? slug : String(value);
  }
  return out;
}

export function formatOptionValues(
  options?: Record<string, unknown> | null,
  defs?: OptionDef[] | null,
  locale?: string,
): string {
  if (!options || typeof options !== "object") return "";
  const bits: string[] = [];
  for (const [slug, value] of Object.entries(options)) {
    if (value === null || value === false || value === "") continue;
    const raw = value === true ? slug : String(value);
    bits.push(optionValueLabel(defs, slug, raw, locale));
  }
  return bits.join(" · ");
}

function localizedDisplay(
  text: string | undefined,
  labels: Record<string, string> | null | undefined,
  locale?: string,
): string {
  const lang = (locale || "en").toLowerCase();
  const map = labels || {};
  return map[lang] || map.en || text || "";
}

export function formatDisplayOptions(
  options?: DisplayOption[] | null,
  locale?: string,
): string {
  if (!Array.isArray(options) || options.length === 0) return "";
  const bits: string[] = [];
  for (const item of options) {
    const label = localizedDisplay(item.label, item.labels, locale) || item.slug;
    const value = localizedDisplay(item.value_label || item.value, item.value_labels, locale) || item.value;
    if (!label || !value) continue;
    bits.push(`${label}: ${value}`);
  }
  return bits.join(" · ");
}

/** Attribute-like option slugs — keep on PDP, hide on cart/order line cards. */
const LINE_ITEM_OPTION_EXCLUDE = new Set([
  "material",
  "fit",
  "gender",
  "capacity",
  "style",
  "metal",
  "length",
  "ingredients",
]);

/** Compact variant line for cart / order rows (size · color), no material etc. */
export function formatLineItemOptions(
  options?: DisplayOption[] | null,
  fallback?: Record<string, unknown> | null,
  locale?: string,
): string {
  const filtered = Array.isArray(options)
    ? options.filter((row) => !LINE_ITEM_OPTION_EXCLUDE.has(String(row.slug || "").trim().toLowerCase()))
    : [];
  const fromDisplay = formatDisplayOptions(filtered, locale);
  if (fromDisplay) return fromDisplay;
  if (!fallback || typeof fallback !== "object") return "";
  const bits: string[] = [];
  for (const [slug, value] of Object.entries(fallback)) {
    if (LINE_ITEM_OPTION_EXCLUDE.has(slug.toLowerCase())) continue;
    if (value === null || value === false || value === "") continue;
    bits.push(value === true ? slug : String(value));
  }
  return bits.join(" · ");
}

export function optionValueLabel(
  defs: OptionDef[] | null | undefined,
  slug: string,
  value: string,
  locale?: string,
): string {
  const def = defs?.find((row) => row.slug === slug);
  if (!def?.choices?.length) return value;
  const lang = (locale || "en").toLowerCase();
  for (const item of def.choices) {
    if (typeof item === "string") {
      if (item.toLowerCase() === value.toLowerCase()) return item;
      continue;
    }
    const itemValue = String(item.value ?? item.label ?? "");
    if (itemValue.toLowerCase() !== value.toLowerCase()) continue;
    const labels = item.labels || {};
    return (
      labels[lang] ||
      labels.en ||
      String(item.label ?? item.value ?? value)
    );
  }
  return value;
}

export function optionAxes(
  variants: ProductVariant[],
  defs: OptionDef[] | undefined,
  locale?: string,
): OptionAxis[] {
  const present = new Set<string>();
  for (const variant of variants) {
    for (const slug of Object.keys(variantOptionMap(variant))) present.add(slug);
  }
  if (!present.size) return [];

  const defBySlug = new Map((defs || []).map((def) => [def.slug, def]));
  const lang = (locale || "en").toLowerCase();

  const resolveLabel = (def: OptionDef | undefined, slug: string) => {
    const labels = def?.labels || {};
    return (
      labels[lang] ||
      labels.en ||
      def?.label ||
      slug
    );
  };

  if (defs?.length) {
    const ordered: OptionAxis[] = defs
      .filter((def) => present.has(def.slug))
      .map((def) => ({
        slug: def.slug,
        label: resolveLabel(def, def.slug),
        value_type: def.value_type || (def.slug === "color" ? "color" : "text"),
      }));
    const known = new Set(ordered.map((row) => row.slug));
    for (const slug of present) {
      if (known.has(slug)) continue;
      const def = defBySlug.get(slug);
      ordered.push({
        slug,
        label: resolveLabel(def, slug),
        value_type: def?.value_type || (slug === "color" ? "color" : "text"),
      });
    }
    return ordered;
  }

  return [...present].sort().map((slug) => ({
    slug,
    label: slug,
    value_type: slug === "color" ? "color" : "text",
  }));
}

export function optionValues(
  variants: ProductVariant[],
  slug: string,
  selected: OptionSelection,
): string[] {
  const matched = variants.filter((variant) => {
    const opts = variantOptionMap(variant);
    for (const [key, value] of Object.entries(selected)) {
      if (key === slug || !value) continue;
      if ((opts[key] || "").toLowerCase() !== value.toLowerCase()) return false;
    }
    return Boolean(opts[slug]);
  });
  const source = matched.length ? matched : variants;
  return uniquePreserve(source.map((variant) => variantOptionMap(variant)[slug] || ""));
}

export function findVariant(
  variants: ProductVariant[],
  selected: OptionSelection,
): ProductVariant | undefined {
  const entries = Object.entries(selected).filter(([, value]) => Boolean(value?.trim()));
  if (!entries.length) {
    return variants.find((variant) => Object.keys(variantOptionMap(variant)).length === 0) || variants[0];
  }
  return variants.find((variant) => {
    const opts = variantOptionMap(variant);
    return entries.every(([slug, value]) => (opts[slug] || "").toLowerCase() === value.toLowerCase());
  });
}

/** @deprecated Prefer optionAxes / optionValues — kept for transitional imports. */
export function productColors(variants: ProductVariant[]): string[] {
  return optionValues(variants, "color", {});
}

/** @deprecated Prefer optionAxes / optionValues */
export function productSizes(variants: ProductVariant[], color: string): string[] {
  return optionValues(variants, "size", color ? { color } : {});
}

const NAMED_SWATCHES: Record<string, string> = {
  ivory: "#f4efe6",
  cream: "#efe8e0",
  gold: "#ceaa73",
  white: "#faf7f2",
  black: "#121212",
  nude: "#e4d5c5",
  taupe: "#b9a89a",
  sand: "#d8c7b0",
  champagne: "#e6d5b8",
};

const CSS_COLOR_RE =
  /^(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|rgba?\(\s*[\d.%]+\s*,\s*[\d.%]+\s*,\s*[\d.%]+(?:\s*,\s*[\d.]+)?\s*\))$/i;

export function isCssColor(value: string): boolean {
  return CSS_COLOR_RE.test(value.trim());
}

export function colorSwatch(name: string): string {
  const key = name.trim();
  if (isCssColor(key)) return key;
  const named = NAMED_SWATCHES[key.toLowerCase()];
  if (named) return named;
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return `hsl(${hash % 360} 16% 64%)`;
}

export function productCareHtml(product: ProductDetail): string {
  return product.care?.trim() || "";
}

export function productIngredientsHtml(product: ProductDetail): string {
  return product.ingredients?.trim() || "";
}

export function productMetaLines(product: ProductDetail, skuLabel = "SKU"): string[] {
  const lines: string[] = [];
  if (product.sku) lines.push(`${skuLabel} ${product.sku}`);
  if (product.category?.name) lines.push(product.category.name);
  if (product.brand?.name) lines.push(product.brand.name);
  return lines;
}

/** @deprecated Prefer productCareHtml + productMetaLines */
export function productInformationText(product: ProductDetail, skuLabel = "SKU"): string {
  const bits = [productCareHtml(product), ...productMetaLines(product, skuLabel)].filter(Boolean);
  return bits.join("\n\n");
}

export function productMaterialsText(product: ProductDetail): string {
  return productIngredientsHtml(product);
}
