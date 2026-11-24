"use client";

import { useCallback, useEffect } from "react";
import { useParams } from "next/navigation";

import { OrderSuccessView } from "@/market/components/profile/order-success-view";
import { useLocalizedRouter } from "@/market/components/ui/localized-link";
import { OrderSuccessPageSkeleton } from "@/market/components/ui/skeleton";
import { ClientApiError } from "@/market/lib/api";
import { setCheckoutFlowLock } from "@/market/lib/checkout-flow";
import { clearCheckoutStackSession } from "@/market/lib/checkout-stack-session";
import { useCachedQuery } from "@/market/lib/hooks/use-cached-query";
import { usePageHeaderTitle } from "@/market/lib/hooks/use-page-header-title";
import { dictionaries } from "@/market/lib/i18n";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { isValidOrderId } from "@/market/lib/order-id";
import { fetchOrder, type Order } from "@/market/lib/orders";

/**
 * SPA order success — Telegram market has no JWT cookies for RSC loadOrder,
 * so we fetch with initData on the client (same as order detail).
 */
export function OrderSuccessPageClient({ id: idProp }: { id?: string }) {
  const params = useParams<{ id?: string }>();
  const router = useLocalizedRouter();
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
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
    setCheckoutFlowLock(true);
    return () => {
      clearCheckoutStackSession();
      setCheckoutFlowLock(false);
    };
  }, []);

  const awaitingOrder = valid && (loading || !order) && !missing;
  usePageHeaderTitle(t.orderCreatingTitle, { loading: awaitingOrder });

  useEffect(() => {
    if (missing) router.replace("/orders");
  }, [missing, router]);

  if (missing || (loading && !order) || !order) {
    return <OrderSuccessPageSkeleton />;
  }

  return <OrderSuccessView order={order} />;
}
