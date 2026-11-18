"use client";

import { useCallback } from "react";
import { notFound, useParams } from "next/navigation";

import { OrderDetailView } from "@/market/components/profile/order-detail-view";
import { OrderDetailPageSkeleton } from "@/market/components/ui/skeleton";
import { ClientApiError } from "@/market/lib/api";
import { useCachedQuery } from "@/market/lib/hooks/use-cached-query";
import { isValidOrderId } from "@/market/lib/load-order";
import { fetchOrder, type Order } from "@/market/lib/orders";

/**
 * SPA order detail — paints from list-seeded cache; skeleton only on miss.
 */
export function OrderDetailPageClient({ id: idProp }: { id?: string }) {
  const params = useParams<{ id?: string }>();
  const id = (idProp || params?.id || "").trim();

  const fetcher = useCallback(() => {
    if (!id) return Promise.reject(new Error("missing order"));
    return fetchOrder(id);
  }, [id]);

  const { data: order, loading, error } = useCachedQuery<Order>(
    id ? `order:detail:${id}` : null,
    fetcher,
    { staleMs: 30_000, enabled: Boolean(id) && isValidOrderId(id) },
  );

  if (!id || !isValidOrderId(id)) {
    notFound();
  }

  if (loading && !order) {
    return (
      <main className="bg-cream pt-[var(--header-h)]">
        <OrderDetailPageSkeleton />
      </main>
    );
  }

  if (!order) {
    if (error instanceof ClientApiError && (error.status === 404 || error.status === 403)) {
      notFound();
    }
    return (
      <main className="bg-cream pt-[var(--header-h)]">
        <OrderDetailPageSkeleton />
      </main>
    );
  }

  return <OrderDetailView order={order} />;
}
