import { DESIGN_MOCK_PASSTHROUGH, designMockFetch } from "@/market/lib/design-mock-api";
import { isDesignMode } from "@/market/lib/design-mode";
import { serverFetchAuth } from "@/market/lib/api-server-auth";
import type { Locale } from "@/market/lib/i18n/locale";
import { isValidOrderId } from "@/market/lib/order-id";
import type { Order } from "@/market/lib/orders";

export { isValidOrderId } from "@/market/lib/order-id";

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
