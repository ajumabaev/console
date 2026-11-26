import type { ProductStatusKey } from "@/content/dashboard/products";
import type { CategoryStatusKey } from "@/content/dashboard/categories";
import type { CustomerStatusKey } from "@/content/dashboard/customers";
import type { OrderStatusKey } from "@/content/dashboard/messages";
import { normalizeOrderStatus } from "@/lib/order-status";
import type {
  CategoryListItem,
  CustomerListItem,
  OrderListItem,
  ProductListItem,
  ProductStatus,
} from "@/types/api";

const DEFAULT_PRODUCT_TONE = "#71717a";

export function mapProductStatus(status: ProductStatus): ProductStatusKey {
  if (status === "out_of_stock") return "outOfStock";
  if (status === "archived") return "archived";
  return "active";
}

export type ProductRow = {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: string;
  stock: number;
  status: ProductStatusKey;
  tone: string;
  coverUrl: string | null;
  coverVariants?: Record<string, string> | null;
};

export function mapProductRow(item: ProductListItem): ProductRow {
  return {
    id: String(item.id),
    name: item.name,
    sku: item.sku,
    category: item.category_name ?? "",
    price: item.price,
    stock: item.stock,
    status: mapProductStatus(item.status),
    tone: item.tone || DEFAULT_PRODUCT_TONE,
    coverUrl: item.cover_url?.trim() || null,
    coverVariants: item.cover_variants ?? null,
  };
}

export type CategoryRow = {
  id: string;
  name: string;
  productsLabel: string;
  productsCount: number;
  status: CategoryStatusKey;
  sortOrder: number;
};

export function mapCategoryRow(item: CategoryListItem): CategoryRow {
  return {
    id: String(item.id),
    name: item.name,
    productsLabel: String(item.products_count),
    productsCount: item.products_count,
    status: item.is_active ? "active" : "inactive",
    sortOrder: item.sort_order,
  };
}

export type OrderRow = {
  id: string;
  orderId: number;
  customer: string;
  handle: string;
  amount: string;
  status: OrderStatusKey;
  date: string;
  products: Array<{
    name: string;
    qty: number;
    tone: string;
    image_url: string | null;
    image_variants: Record<string, string> | null;
  }>;
};

export function mapOrderRow(item: OrderListItem): OrderRow {
  const created = item.created_at ? new Date(item.created_at) : null;
  const date =
    created && !Number.isNaN(created.getTime())
      ? created.toLocaleDateString()
      : item.created_at;

  return {
    id: item.number,
    orderId: item.id,
    customer: item.customer_name,
    handle: item.customer_username
      ? item.customer_username.replace(/^@+/, "")
      : "",
    amount: item.total,
    status: normalizeOrderStatus(item.status),
    date,
    products: (item.products ?? []).map((p) => ({
      name: p.name,
      qty: p.qty,
      tone: p.tone || DEFAULT_PRODUCT_TONE,
      image_url: p.image_url?.trim() || null,
      image_variants: p.image_variants ?? null,
    })),
  };
}

export type CustomerRow = {
  id: string;
  name: string;
  username: string;
  orders: number;
  spent: string;
  lastOrder: string;
  status: CustomerStatusKey;
  lastOrderAt: string | null;
  createdAt: string | null;
  online: boolean;
  lastSeenAt: string | null;
};

function resolveCustomerAccessStatus(
  item: CustomerListItem,
): CustomerStatusKey {
  if (item.is_blocked) return "blocked";
  if (item.is_frozen) return "frozen";
  if (item.status === "active" || item.status === "frozen" || item.status === "blocked") {
    return item.status;
  }
  return "active";
}

export function mapCustomerRow(item: CustomerListItem): CustomerRow {
  const last = item.last_order_at ? new Date(item.last_order_at) : null;
  const lastOrder =
    last && !Number.isNaN(last.getTime())
      ? last.toLocaleDateString()
      : item.last_order_at ?? "";

  return {
    id: String(item.id),
    name: item.display_name,
    username: item.username
      ? item.username.replace(/^@+/, "")
      : "",
    orders: item.orders_count,
    spent: item.total_spent,
    lastOrder,
    status: resolveCustomerAccessStatus(item),
    lastOrderAt: item.last_order_at,
    createdAt: item.created_at ?? null,
    online: Boolean(item.presence?.online),
    lastSeenAt: item.presence?.last_seen_at ?? null,
  };
}

/** Days ago from ISO date for client period filters. */
export function daysAgoFromIso(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return null;
  return Math.max(0, Math.floor((Date.now() - ts) / 86_400_000));
}
