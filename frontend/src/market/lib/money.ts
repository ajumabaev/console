import type { ProductCard, ProductDetail, ProductVariant } from "@/market/lib/catalog";
import type { CartItem, CartPayload } from "@/market/lib/cart";

/** Read store-native amount with legacy `*_usd` fallbacks (values are not USD on prod). */
export function readStoreAmount(
  primary: string | null | undefined,
  legacyUsd?: string | null,
): string {
  const pick = (primary ?? legacyUsd ?? "").trim();
  return pick || "0";
}

export function productListPrice(product: Pick<ProductCard, "price" | "price_from_usd" | "currency">): {
  amount: string;
  currency: string;
} {
  return {
    amount: readStoreAmount(product.price, product.price_from_usd),
    currency: (product.currency || "UZS").toUpperCase(),
  };
}

export function variantUnitPrice(
  variant: Pick<ProductVariant, "price" | "price_usd">,
  product: Pick<ProductCard, "price" | "price_from_usd">,
): string {
  return readStoreAmount(variant.price, variant.price_usd ?? product.price ?? product.price_from_usd);
}

export function normalizeProductCard<T extends ProductCard>(card: T): T {
  const amount = readStoreAmount(card.price, card.price_from_usd);
  const currency = (card.currency || "UZS").toUpperCase();
  return {
    ...card,
    price: amount,
    currency,
    price_from_usd: card.price_from_usd ?? amount,
  };
}

export function normalizeProductDetail(product: ProductDetail): ProductDetail {
  const base = normalizeProductCard(product);
  const currency = base.currency;
  const variants = (product.variants || []).map((variant) => {
    const amount = readStoreAmount(variant.price, variant.price_usd);
    return {
      ...variant,
      price: amount,
      price_usd: variant.price_usd ?? amount,
    };
  });
  return { ...base, variants, currency: product.currency || currency };
}

export function normalizeCartItem(item: CartItem): CartItem {
  const unit = readStoreAmount(item.unit_price, item.unit_price_usd);
  const line = readStoreAmount(item.line_total, item.line_total_usd);
  const snapshot =
    item.snapshot === null
      ? null
      : item.snapshot
        ? { ...item.snapshot }
        : undefined;
  return {
    ...item,
    snapshot,
    unit_price: unit,
    line_total: line,
    unit_price_usd: item.unit_price_usd ?? unit,
    line_total_usd: item.line_total_usd ?? line,
  };
}

export function normalizeCartPayload(cart: CartPayload): CartPayload {
  const currency = (cart.currency || "UZS").toUpperCase();
  const subtotal = readStoreAmount(cart.subtotal, cart.subtotal_usd);
  const shipping = readStoreAmount(cart.shipping, cart.shipping_usd);
  const total = readStoreAmount(cart.total, cart.total_usd);
  return {
    ...cart,
    currency,
    items: (cart.items || []).map(normalizeCartItem),
    subtotal,
    shipping,
    total,
    subtotal_usd: cart.subtotal_usd ?? subtotal,
    shipping_usd: cart.shipping_usd ?? shipping,
    total_usd: cart.total_usd ?? total,
  };
}