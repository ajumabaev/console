import { DESIGN_MOCK_PASSTHROUGH, designMockFetch } from "@/market/lib/design-mock-api";
import { isDesignMode } from "@/market/lib/design-mode";
import { serverFetchAuth } from "@/market/lib/api-server-auth";
import type { Locale } from "@/market/lib/i18n/locale";
import type { Order } from "@/market/lib/orders";

const ORDER_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidOrderId(value: string): boolean {
  return ORDER_ID_RE.test(value.trim());
}

export async function loadOrder(locale: Locale, orderId: string): Promise<Order | null> {
  const id = orderId.trim();
  if (!isValidOrderId(id)) return null;

  if (isDesignMode()) {
    try {
      const mocked = designMockFetch<Order>(`/orders/${encodeURIComponent(id)}`);
      if (mocked !== DESIGN_MOCK_PASSTHROUGH) return mocked;
    } catch {
      return null;
    }
  }

  try {
    return await serverFetchAuth<Order>(`/orders/${encodeURIComponent(id)}`, locale);
  } catch {
    return null;
  }
}
