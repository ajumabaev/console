import { getActiveAccountId, scopedStorageKey } from "@/market/lib/account-local-state";
import type { MediaPayload } from "@/market/lib/catalog";
import type { DisplayOption } from "@/market/lib/product";
import { legacyStorageKey } from "@/market/lib/storage-migrate";

export type CartItem = {
  id: number;
  quantity: number;
  sku: string;
  /** Present on live + design-mode carts — preferred match key on PDP. */
  variant_id?: number;
  options?: Record<string, string | boolean | number>;
  options_display?: DisplayOption[];
  available: number;
  unavailable?: boolean;
  name: string;
  product_slug: string;
  unit_price?: string;
  line_total?: string;
  unit_price_usd: string;
  line_total_usd: string;
  cover: MediaPayload | null;
  material?: string;
};

export type CartPayload = {
  currency: string;
  items: CartItem[];
  subtotal?: string;
  shipping?: string;
  total?: string;
  subtotal_usd: string;
  shipping_usd: string;
  total_usd: string;
};

export const EMPTY_CART: CartPayload = {
  currency: "UZS",
  items: [],
  subtotal: "0.00",
  shipping: "0.00",
  total: "0.00",
  subtotal_usd: "0.00",
  shipping_usd: "0.00",
  total_usd: "0.00",
};

export function cartCount(cart: CartPayload | null | undefined): number {
  return (cart?.items || []).reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
}

export function findCartItem(
  cart: CartPayload,
  productSlug: string,
  variantSku: string,
  variantId?: number,
) {
  if (typeof variantId === "number" && variantId > 0) {
    const byVariant = cart.items.find((item) => item.variant_id === variantId);
    if (byVariant) return byVariant;
  }
  const sku = variantSku.trim();
  if (!sku) return undefined;
  return cart.items.find((item) => item.product_slug === productSlug && item.sku === sku);
}

function formatMoneyAmount(value: number): string {
  return value.toFixed(2);
}

function withCartTotals(cart: CartPayload, items: CartItem[]): CartPayload {
  const subtotalNum = items.reduce(
    (sum, item) => sum + Number(item.line_total ?? item.line_total_usd ?? 0),
    0,
  );
  const shippingNum = Number(cart.shipping ?? cart.shipping_usd ?? 0);
  const subtotal = formatMoneyAmount(subtotalNum);
  const total = formatMoneyAmount(subtotalNum + shippingNum);
  const shipping = formatMoneyAmount(shippingNum);
  return {
    ...cart,
    items,
    subtotal,
    shipping,
    total,
    subtotal_usd: subtotal,
    shipping_usd: shipping,
    total_usd: total,
  };
}

export function applyCartItemQuantity(cart: CartPayload, itemId: number, quantity: number): CartPayload {
  if (quantity <= 0) {
    return withCartTotals(
      cart,
      cart.items.filter((item) => item.id !== itemId),
    );
  }

  const items = cart.items.map((item) => {
    if (item.id !== itemId) return item;
    const unit = Number(item.unit_price ?? item.unit_price_usd) || 0;
    const line = formatMoneyAmount(unit * quantity);
    return {
      ...item,
      quantity,
      line_total: line,
      line_total_usd: line,
    };
  });

  return withCartTotals(cart, items);
}

/** Optimistic line for a variant not yet confirmed by the server (temp negative id). */
export function applyOptimisticAdd(
  cart: CartPayload,
  input: {
    tempId: number;
    variantId: number;
    quantity: number;
    currency: string;
    name: string;
    productSlug: string;
    sku: string;
    unitPrice: string;
    /** @deprecated use unitPrice */
    unitPriceUsd?: string;
    cover?: MediaPayload | null;
    available?: number;
  },
): CartPayload {
  const qty = Math.max(1, Math.floor(input.quantity) || 1);
  const existing = cart.items.find((item) => item.variant_id === input.variantId);
  if (existing) {
    return applyCartItemQuantity(cart, existing.id, (Number(existing.quantity) || 0) + qty);
  }
  const unit = Number(input.unitPrice ?? input.unitPriceUsd) || 0;
  const unitStr = formatMoneyAmount(unit);
  const lineStr = formatMoneyAmount(unit * qty);
  const line: CartItem = {
    id: input.tempId,
    variant_id: input.variantId,
    quantity: qty,
    sku: input.sku,
    available: input.available ?? 99,
    name: input.name,
    product_slug: input.productSlug,
    unit_price: unitStr,
    line_total: lineStr,
    unit_price_usd: unitStr,
    line_total_usd: lineStr,
    cover: input.cover ?? null,
  };
  return withCartTotals(
    { ...cart, currency: input.currency || cart.currency },
    [...cart.items, line],
  );
}

export function remapCartItemId(cart: CartPayload, fromId: number, toId: number): CartPayload {
  if (fromId === toId) return cart;
  return {
    ...cart,
    items: cart.items.map((item) => (item.id === fromId ? { ...item, id: toId } : item)),
  };
}

export function cartPath() {
  return "/cart";
}

const CART_CACHE_BASE = "storebox-cart-cache";

type CartCachePayload = {
  cart: CartPayload;
  accountId?: string | null;
};

export function readCartCache(): CartPayload | null {
  if (typeof window === "undefined") return null;
  try {
    const accountId = getActiveAccountId();
    const nextKey = scopedStorageKey(CART_CACHE_BASE, accountId);
    const legacyKey = scopedStorageKey(legacyStorageKey("-cart-cache"), accountId);
    let raw = window.sessionStorage.getItem(nextKey);
    if (!raw) {
      raw = window.sessionStorage.getItem(legacyKey);
      if (raw) {
        window.sessionStorage.setItem(nextKey, raw);
        window.sessionStorage.removeItem(legacyKey);
      }
    }
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CartCachePayload;
    if (!parsed.cart) return null;
    if (parsed.accountId && accountId && parsed.accountId !== accountId) return null;
    return parsed.cart;
  } catch {
    return null;
  }
}

export function writeCartCache(cart: CartPayload) {
  if (typeof window === "undefined") return;
  try {
    const accountId = getActiveAccountId();
    const payload: CartCachePayload = { cart, accountId };
    window.sessionStorage.setItem(scopedStorageKey(CART_CACHE_BASE, accountId), JSON.stringify(payload));
  } catch {
    // Ignore quota / private mode errors.
  }
}

export function clearCartCache() {
  if (typeof window === "undefined") return;
  try {
    const accountId = getActiveAccountId();
    if (accountId) {
      window.sessionStorage.removeItem(scopedStorageKey(CART_CACHE_BASE, accountId));
      window.sessionStorage.removeItem(scopedStorageKey(legacyStorageKey("-cart-cache"), accountId));
    }
    window.sessionStorage.removeItem(CART_CACHE_BASE);
    window.sessionStorage.removeItem(legacyStorageKey("-cart-cache"));
  } catch {
    /* ignore */
  }
}
