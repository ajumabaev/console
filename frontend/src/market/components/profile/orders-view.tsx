"use client";

import { Package } from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "@/market/components/auth/auth-provider";
import { ProductImage } from "@/market/components/media/product-image";
import { PickupCodeSheet } from "@/market/components/orders/pickup-code-sheet";
import { EmptyState } from "@/market/components/ui/empty-state";
import { InfiniteScrollAnchor } from "@/market/components/ui/infinite-scroll-anchor";
import { LocalizedLink } from "@/market/components/ui/localized-link";
import { OrderCardSkeleton, OrdersListSkeleton } from "@/market/components/ui/skeleton";
import { accountScopeId } from "@/market/lib/account-local-state";
import { mediaUrl } from "@/market/lib/catalog";
import { cn } from "@/market/lib/cn";
import { formatMoney } from "@/market/lib/format";
import { useInfinitePagedQuery } from "@/market/lib/hooks/use-infinite-paged-query";
import { usePageHeaderTitle } from "@/market/lib/hooks/use-page-header-title";
import { dictionaries, t as translate } from "@/market/lib/i18n";
import { MarketOrderStatusBadge } from "@/market/components/orders/order-status-badge";
import {
  fetchOrder,
  fetchOrders,
  formatOrderDate,
  isOrderPickupReady,
  sortOrdersNewestFirst,
  type Order,
} from "@/market/lib/orders";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { seedOrderDetailCache } from "@/market/lib/warm-app-data";

const PAGE_SIZE = 10;
type Tab = "all" | "active";

function trenchRadius(index: number, total: number): string {
  // Top trench always sits above the first card → top corners rounded.
  if (total <= 1) return "rounded-t-card";
  if (index === 0) return "rounded-card";
  if (index === total - 1) return "rounded-t-card";
  return "rounded-card";
}

export function OrdersView() {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const { user, boot, sessionResolved } = useAuth();
  const accountId = accountScopeId(user);
  const bootReady = boot === "ready";
  const authReady = bootReady && Boolean(accountId);
  const [tab, setTab] = useState<Tab>("active");

  const fetchPage = useCallback(async (page: number, pageSize: number) => {
    // Never swallow failures into [] — that caches "no orders" until Mini App reopen.
    const data = await fetchOrders({ page, pageSize, scope: tab });
    return {
      items: sortOrdersNewestFirst(data.items ?? []),
      total: Number(data.total) || 0,
    };
  }, [tab]);

  const { items, loading, loadingMore, hasMore, sentinelRef, reload, error } = useInfinitePagedQuery<Order>({
    key: authReady ? `orders:${accountId}:${tab}` : null,
    enabled: authReady,
    pageSize: PAGE_SIZE,
    staleMs: 30_000,
    refetchOnMount: true,
    fetchPage,
    getItemId: (order) => order.id,
  });

  const lastVisibilityReload = useRef(0);
  useEffect(() => {
    if (!authReady) return;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastVisibilityReload.current < 30_000) return;
      lastVisibilityReload.current = now;
      void reload();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [authReady, reload]);

  const sortedItems = useMemo(() => sortOrdersNewestFirst(items), [items]);

  const showSkeleton =
    sortedItems.length === 0 &&
    (!bootReady || !sessionResolved || (authReady && loading));

  const showEmpty =
    sortedItems.length === 0 &&
    bootReady &&
    sessionResolved &&
    !(authReady && loading);

  usePageHeaderTitle(t.myOrders, { loading: showSkeleton && sessionResolved });
  const skeletonExtra = loadingMore ? 2 : 0;
  const listTotal = sortedItems.length + skeletonExtra;

  return (
    <>
      <nav
        className="border-b border-ink/10 bg-cream"
        role="tablist"
        aria-label={t.myOrders}
      >
        <div className="flex w-full items-stretch">
          <TabButton label={t.ordersActive} active={tab === "active"} onClick={() => setTab("active")} />
          <TabButton label={t.ordersAll} active={tab === "all"} onClick={() => setTab("all")} />
        </div>
      </nav>

      <div
        className={cn(
          "flex min-h-[calc(100dvh-var(--header-h)-var(--bottom-nav-h)-2.75rem)] flex-col",
          showSkeleton || sortedItems.length > 0 ? "bg-stone" : "bg-cream",
        )}
      >
        {showSkeleton ? (
          <OrdersListSkeleton count={3} />
        ) : showEmpty ? (
          <EmptyOrders tab={tab} failed={Boolean(error)} onRetry={() => void reload()} />
        ) : (
          <ul className="flex flex-1 flex-col">
            {sortedItems.map((order, index) => (
              <li key={order.id} className="contents">
                <div className="h-2.5 shrink-0 bg-stone" aria-hidden />
                <div
                  className={cn(
                    "overflow-hidden bg-cream",
                    trenchRadius(index, listTotal),
                    index === listTotal - 1 && "flex-1",
                  )}
                >
                  <OrderCard order={order} />
                </div>
              </li>
            ))}
            {loadingMore
              ? Array.from({ length: 2 }).map((_, index) => {
                  const listIndex = sortedItems.length + index;
                  return (
                    <li key={`more-${index}`} className="contents">
                      <div className="h-2.5 shrink-0 bg-stone" aria-hidden />
                      <div
                        className={cn(
                          "overflow-hidden bg-cream",
                          trenchRadius(listIndex, listTotal),
                          listIndex === listTotal - 1 && "flex-1",
                        )}
                      >
                        <OrderCardSkeleton />
                      </div>
                    </li>
                  );
                })
              : null}
          </ul>
        )}
        <InfiniteScrollAnchor ref={sentinelRef} active={hasMore && !showSkeleton} />
      </div>
    </>
  );
}

function OrderCard({ order: initial }: { order: Order }) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const [pickupOpen, setPickupOpen] = useState(false);
  const [order, setOrder] = useState(initial);
  const pickupReady = isOrderPickupReady(order);

  useEffect(() => {
    setOrder(initial);
  }, [initial]);

  const openPickupSheet = () => {
    setPickupOpen(true);
    void fetchOrder(order.id)
      .then((next) => setOrder(next))
      .catch(() => undefined);
  };

  return (
    <>
      <div className="site-wrap">
        <LocalizedLink
          href={`/orders/${order.id}`}
          prefetch={false}
          className="group block text-ink no-underline transition-colors hover:text-ink"
          onPointerEnter={() => seedOrderDetailCache(order)}
          onFocus={() => seedOrderDetailCache(order)}
        >
          <div className="flex items-center justify-between gap-4 pt-6 pb-3">
            <div className="min-w-0">
              <p className="font-sans text-[15px] font-semibold leading-tight tracking-wide text-ink">
                {translate(t, "orderNumber", { number: order.number })}
              </p>
              <p className="mt-1.5 font-sans text-[12px] font-normal tracking-wide text-muted">
                {formatOrderDate(order.created_at, locale)}
              </p>
            </div>
            <MarketOrderStatusBadge status={order.status} />
          </div>

          {order.items.length > 0 ? (
            <div className="flex gap-2 overflow-x-auto border-b border-ink/10 py-4">
              {order.items.map((item, index) => {
                const cover = item.snapshot?.cover ?? undefined;
                return (
                  <ProductImage
                    key={`${item.sku}-${index}`}
                    cover={cover}
                    alt={item.name}
                    preset="cart"
                    sizes="60px"
                    className="w-[3.75rem] shrink-0 rounded-card"
                  />
                );
              })}
            </div>
          ) : null}

          <div className={cn("flex items-center justify-between gap-6 pt-5", pickupReady ? "pb-4" : "pb-[25px]")}>
            <div>
              <p className="font-sans text-[12px] font-normal tracking-wide text-muted">{t.total}</p>
              <p className="mt-1 font-display text-[15px] font-bold tracking-tight text-ink">
                {formatMoney(order.total, order.currency, null, locale)}
              </p>
            </div>
            <span className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-accent px-4 font-sans text-[12px] font-semibold tracking-wide text-[var(--on-accent)]">
              {t.viewOrder}
            </span>
          </div>
        </LocalizedLink>

        {pickupReady ? (
          <div className="pb-5">
            <button
              type="button"
              className="inline-flex h-11 w-full items-center justify-center rounded-control bg-cta px-6 font-sans text-[13px] font-semibold tracking-cta text-[var(--on-cta)] transition-colors hover:bg-cta-hover"
              onClick={openPickupSheet}
            >
              {t.orderPickupCta}
            </button>
          </div>
        ) : null}
      </div>

      <PickupCodeSheet open={pickupOpen} onClose={() => setPickupOpen(false)} order={order} />
    </>
  );
}

function TabButton({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      className={cn(
        "flex h-11 flex-1 items-center justify-center border-b-2 bg-transparent px-2 font-sans text-[13px] font-normal tracking-wide",
        active ? "border-ink text-ink" : "border-transparent text-muted",
      )}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function EmptyOrders({
  tab,
  failed,
  onRetry,
}: {
  tab: Tab;
  failed?: boolean;
  onRetry?: () => void;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];

  return (
    <EmptyState
      fill
      icon={<Package size={34} weight="duotone" />}
      description={
        failed
          ? t.ordersEmptyHint
          : tab === "active"
            ? t.ordersEmptyActive
            : t.ordersEmptyAll
      }
      action={
        failed && onRetry ? (
          <button
            type="button"
            className="inline-flex h-12 w-full items-center justify-center rounded-control bg-cta px-8 font-sans text-[13px] font-semibold tracking-cta text-[var(--on-cta)] hover:bg-cta-hover"
            onClick={onRetry}
          >
            {t.sessionExpiredReload}
          </button>
        ) : undefined
      }
    />
  );
}
