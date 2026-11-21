"use client";

import { useCallback, useEffect } from "react";
import { useParams } from "next/navigation";

import { OrderDetailView } from "@/market/components/profile/order-detail-view";
import { useLocalizedRouter } from "@/market/components/ui/localized-link";
import { OrderDetailPageSkeleton } from "@/market/components/ui/skeleton";
import { ClientApiError } from "@/market/lib/api";
import { useCachedQuery } from "@/market/lib/hooks/use-cached-query";
import { isValidOrderId } from "@/market/lib/order-id";
import { fetchOrder, type Order } from "@/market/lib/orders";

/**
 * SPA order detail — paints from list-seeded cache; skeleton only on miss.
 * Missing orders replace to /orders (avoid root notFound → StoreBox 404 + broken back).
 */
export function OrderDetailPageClient({ id: idProp }: { id?: string }) {
  const params = useParams<{ id?: string }>();
  const router = useLocalizedRouter();
  const id = (idProp || params?.id || "").trim();
  const valid = Boolean(id) && isValidOrderId(id);

  const fetcher = useCallback(() => {
    if (!id) return Promise.reject(new Error("missing order"));
    return fetchOrder(id);
  }, [id]);

  const { data: order, loading, error } = useCachedQuery<Order>(
    valid ? `order:detail:${id}` : null,
    fetcher,
    { staleMs: 30_000, enabled: valid },
  );

  const missing =
    !valid ||
    (!loading &&
      !order &&
      error instanceof ClientApiError &&
      (error.status === 404 ||
        error.status === 403 ||
        error.status === 422 ||
        error.code === "ORDER_NOT_FOUND" ||
        error.code === "PHONE_REQUIRED"));

  useEffect(() => {
    if (missing) router.replace("/orders");
  }, [missing, router]);

  if (missing || (loading && !order) || !order) {
    return (
      <main className="bg-cream pt-[var(--header-h)]">
        <OrderDetailPageSkeleton />
      </main>
    );
  }

  return <OrderDetailView order={order} />;
}
