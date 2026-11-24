"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";

import { OrderCreatingCenter } from "@/market/components/profile/order-creating-center";
import { OrderSuccessView } from "@/market/components/profile/order-success-view";
import { useLocalizedRouter } from "@/market/components/ui/localized-link";
import { showToast } from "@/market/components/toast/toast-provider";
import { useCart } from "@/market/components/cart/cart-provider";
import { ClientApiError } from "@/market/lib/api";
import { invalidateOrdersCaches } from "@/market/lib/account-local-state";
import { confirmCardCheckout } from "@/market/lib/checkout";
import {
  isOrderPlacingSuccessId,
  takePendingCardConfirm,
} from "@/market/lib/card-confirm-pending";
import { setCheckoutFlowLock } from "@/market/lib/checkout-flow";
import { clearCheckoutStackSession, readCheckoutPaymentId } from "@/market/lib/checkout-stack-session";
import { invalidateAfterCheckout } from "@/market/lib/cache-invalidation";
import { useCachedQuery } from "@/market/lib/hooks/use-cached-query";
import { usePageHeaderTitle } from "@/market/lib/hooks/use-page-header-title";
import { dictionaries } from "@/market/lib/i18n";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { isValidOrderId } from "@/market/lib/order-id";
import { fetchOrder, type Order } from "@/market/lib/orders";
import { writeQueryCache } from "@/market/lib/query-cache";

/**
 * SPA order success — Telegram market has no JWT cookies for RSC loadOrder,
 * so we fetch with initData on the client (same as order detail).
 */
export function OrderSuccessPageClient({ id: idProp }: { id?: string }) {
  const params = useParams<{ id?: string }>();
  const router = useLocalizedRouter();
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const { refreshAfterCheckout } = useCart();
  const id = (idProp || params?.id || "").trim();
  const placing = isOrderPlacingSuccessId(id);
  const validOrderId = Boolean(id) && isValidOrderId(id);
  const valid = validOrderId || placing;
  const placingStarted = useRef(false);
  const [placingActive, setPlacingActive] = useState(placing);

  const fetcher = useCallback(() => {
    if (!id || !validOrderId) return Promise.reject(new Error("missing order"));
    return fetchOrder(id);
  }, [id, validOrderId]);

  const { data: order, loading, error } = useCachedQuery<Order>(
    validOrderId ? `order:detail:${id}` : null,
    fetcher,
    { staleMs: 30_000, enabled: validOrderId },
  );

  const missing =
    !valid ||
    (!placing &&
      validOrderId &&
      !loading &&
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

  const awaitingOrder =
    placingActive || (validOrderId && (loading || !order) && !missing);

  usePageHeaderTitle(null, { hidden: awaitingOrder });

  useEffect(() => {
    if (!placing || placingStarted.current) return;
    placingStarted.current = true;
    const pending = takePendingCardConfirm();
    const paymentId = pending?.paymentId || readCheckoutPaymentId();
    if (!pending?.file || !paymentId) {
      showToast(t.cardTransferConfirmFailed, "error");
      router.replace(
        paymentId ? `/checkout/card?payment=${encodeURIComponent(paymentId)}` : "/checkout",
      );
      setPlacingActive(false);
      return;
    }

    void (async () => {
      try {
        const placed = await confirmCardCheckout(paymentId, pending.file);
        writeQueryCache(`order:detail:${placed.id}`, placed);
        invalidateAfterCheckout();
        invalidateOrdersCaches();
        setPlacingActive(false);
        router.replace(`/orders/${placed.id}/success`);
        void refreshAfterCheckout();
      } catch {
        showToast(t.cardTransferConfirmFailed, "error");
        setPlacingActive(false);
        router.replace(`/checkout/card?payment=${encodeURIComponent(paymentId)}`);
      }
    })();
  }, [placing, refreshAfterCheckout, router, t.cardTransferConfirmFailed]);

  useEffect(() => {
    if (missing && !placing) router.replace("/orders");
  }, [missing, placing, router]);

  if (awaitingOrder || !order) {
    return <OrderCreatingCenter message={t.orderCreatingTitle} />;
  }

  return <OrderSuccessView order={order} />;
}