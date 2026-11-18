import type { ProductStatus } from "@/types/api";

export type StorefrontCartLine = {
  product_id: number;
  quantity: number;
  name: string;
  price: string;
  tone: string | null;
  stock: number;
  status: ProductStatus;
};

export type StorefrontCartState = {
  items: StorefrontCartLine[];
};

export const EMPTY_STOREFRONT_CART: StorefrontCartState = { items: [] };

export function storefrontCartKey(slug: string): string {
  return `storebox:cart:v1:${slug.trim().toLowerCase()}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseLine(raw: unknown): StorefrontCartLine | null {
  if (!isRecord(raw)) return null;
  const productId = Number(raw.product_id);
  const quantity = Number(raw.quantity);
  if (!Number.isFinite(productId) || productId <= 0) return null;
  if (!Number.isFinite(quantity) || quantity <= 0) return null;
  const name = typeof raw.name === "string" ? raw.name : "";
  const price = typeof raw.price === "string" ? raw.price : "0";
  const tone = typeof raw.tone === "string" ? raw.tone : null;
  const stock = Number(raw.stock);
  const status =
    raw.status === "active" ||
    raw.status === "out_of_stock" ||
    raw.status === "archived"
      ? raw.status
      : "active";
  return {
    product_id: productId,
    quantity: Math.floor(quantity),
    name,
    price,
    tone,
    stock: Number.isFinite(stock) ? Math.max(0, Math.floor(stock)) : 0,
    status,
  };
}

export function readStorefrontCart(slug: string): StorefrontCartState {
  if (typeof window === "undefined") return EMPTY_STOREFRONT_CART;
  try {
    const raw = window.localStorage.getItem(storefrontCartKey(slug));
    if (!raw) return EMPTY_STOREFRONT_CART;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !Array.isArray(parsed.items)) {
      return EMPTY_STOREFRONT_CART;
    }
    const items = parsed.items
      .map(parseLine)
      .filter((line): line is StorefrontCartLine => line !== null);
    return { items };
  } catch {
    return EMPTY_STOREFRONT_CART;
  }
}

export function writeStorefrontCart(
  slug: string,
  cart: StorefrontCartState,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      storefrontCartKey(slug),
      JSON.stringify({ items: cart.items }),
    );
  } catch {
    // Quota / private mode — ignore.
  }
}

export function clearStorefrontCart(slug: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(storefrontCartKey(slug));
  } catch {
    // ignore
  }
}

export function cartItemCount(cart: StorefrontCartState): number {
  return cart.items.reduce((sum, item) => sum + item.quantity, 0);
}

function moneyAmount(value: number): string {
  // Integer UZS string for formatUzs / display (no fractional noise).
  return String(Math.round(value));
}

export function cartSubtotal(cart: StorefrontCartState): string {
  const total = cart.items.reduce((sum, item) => {
    const unit = Number(item.price) || 0;
    return sum + unit * item.quantity;
  }, 0);
  return moneyAmount(total);
}

export function lineTotal(item: StorefrontCartLine): string {
  const unit = Number(item.price) || 0;
  return moneyAmount(unit * item.quantity);
}

export type CartProductSnapshot = {
  product_id: number;
  name: string;
  price: string;
  tone: string | null;
  stock: number;
  status: ProductStatus;
};

export function addToStorefrontCart(
  cart: StorefrontCartState,
  product: CartProductSnapshot,
  quantity = 1,
): StorefrontCartState {
  const qty = Math.max(1, Math.floor(quantity));
  const max = Math.max(0, product.stock);
  const existing = cart.items.find((item) => item.product_id === product.product_id);
  if (existing) {
    const nextQty = Math.min(max || existing.quantity + qty, existing.quantity + qty);
    const capped = max > 0 ? Math.min(nextQty, max) : nextQty;
    return {
      items: cart.items.map((item) =>
        item.product_id === product.product_id
          ? {
              ...item,
              ...product,
              quantity: Math.max(1, capped),
            }
          : item,
      ),
    };
  }
  const initialQty = max > 0 ? Math.min(qty, max) : qty;
  if (initialQty <= 0) return cart;
  return {
    items: [
      ...cart.items,
      {
        ...product,
        quantity: initialQty,
      },
    ],
  };
}

export function setStorefrontCartQuantity(
  cart: StorefrontCartState,
  productId: number,
  quantity: number,
): StorefrontCartState {
  if (quantity <= 0) {
    return {
      items: cart.items.filter((item) => item.product_id !== productId),
    };
  }
  return {
    items: cart.items.map((item) => {
      if (item.product_id !== productId) return item;
      const max = item.stock > 0 ? item.stock : quantity;
      return {
        ...item,
        quantity: Math.min(Math.floor(quantity), max),
      };
    }),
  };
}
