"use client";

import { Check, Clock3, ShoppingBag, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { ConfirmModal } from "@/components/dashboard/confirm-modal";
import { CustomerActivityFeed } from "@/components/dashboard/customer-activity-feed";
import { CustomerSessionsTable } from "@/components/dashboard/customer-sessions-table";
import { DetailPageActions } from "@/components/dashboard/detail-page-actions";
import { FilterMenu } from "@/components/dashboard/filter-menu";
import {
  formatMobileCardTitle,
  MobileTableCard,
  MobileTableCardList,
  MobileTableDetailRow,
} from "@/components/dashboard/mobile-table-cards";
import { QueryError } from "@/components/dashboard/query-error";
import { TableEmptyState } from "@/components/dashboard/table-empty-state";
import { TablePagination } from "@/components/dashboard/table-pagination";
import { showToast } from "@/components/toast/toast-provider";
import { Button } from "@/components/ui/button";
import { useLocalizedRouter } from "@/components/ui/localized-link";
import {
  DashboardPageSkeleton,
  TableRowsSkeleton,
} from "@/components/ui/skeleton";
import type {
  CustomerActivityKindKey,
  CustomerEditCopy,
  CustomerEditTabKey,
} from "@/content/dashboard/customer-edit";
import { CUSTOMER_ACTIVITY_KIND_ORDER } from "@/content/dashboard/customer-edit";
import type { CustomerStatusKey } from "@/content/dashboard/customers";
import { getFilterCopy } from "@/content/dashboard/filters";
import type { OrderStatusKey } from "@/content/dashboard/messages";
import { ApiError } from "@/lib/api-client";
import {
  fetchCustomer,
  fetchCustomerActivity,
  fetchOrdersList,
  patchCustomer,
} from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import {
  formatLocaleDate,
  formatLocaleDateTime,
  formatOrderRef,
  formatUzs,
} from "@/lib/format";
import { localizePlace } from "@/lib/localize-place";
import {
  useSetDashboardHeaderActions,
  useSetDashboardPageTitle,
} from "@/lib/dashboard-page-title";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { normalizeOrderStatus } from "@/lib/order-status";
import { formatShowingLabel, paginateItems } from "@/lib/pagination";
import { invalidateQueryCache, QUERY_KEYS } from "@/lib/query-cache";
import {
  PERIOD_ORDER,
  withinPeriodInTimezone,
  type PeriodKey,
} from "@/lib/table-filters";
import { useUserTimezone } from "@/components/dashboard/user-timezone-provider";
import type { CustomerPatchRequest } from "@/types/api";
import type { Locale } from "@/types/landing";

type CustomerActionKey = "freeze" | "unfreeze" | "block" | "unblock";

type CustomerEditViewProps = {
  copy: CustomerEditCopy;
  customerId: number;
  locale: Locale;
};

const PAGE_SIZE = 5;
const ACTIVITY_PAGE_SIZE = 5;

type ActivityKindFilter = "all" | CustomerActivityKindKey;
type OrdersStatusFilter = "all" | OrderStatusKey;
type MenuKey = "kind" | "period" | "orderPeriod" | "orderStatus" | null;

const ORDER_STATUS_ORDER: OrderStatusKey[] = [
  "new",
  "confirmed",
  "assembling",
  "delivering",
  "completed",
  "cancelled",
];

const orderStatusTone: Record<OrderStatusKey, string> = {
  new: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  confirmed: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  assembling: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  delivering: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  completed: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  cancelled: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
};

const OrderStatusIcon = {
  new: Clock3,
  confirmed: Clock3,
  assembling: Clock3,
  delivering: Clock3,
  completed: Check,
  cancelled: X,
} as const;

const statusTone: Record<CustomerStatusKey, string> = {
  active: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  frozen: "bg-inset text-muted",
  blocked: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
};

const TABS: CustomerEditTabKey[] = ["orders", "activity", "sessions"];

function Section({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex flex-col rounded-2xl bg-surface p-4 sm:p-5",
        className,
      )}
    >
      <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">{title}</h2>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
      <span className="text-xs font-medium text-muted">{label}</span>
      <span className="max-w-[65%] text-right text-sm text-ink">{value}</span>
    </div>
  );
}

function avgCheck(totalSpent: string, ordersCount: number): string | null {
  if (ordersCount <= 0) return null;
  const digits = totalSpent.replace(/\D/g, "") || "0";
  return (BigInt(digits) / BigInt(ordersCount)).toString();
}

function frequencyDays(
  createdAt: string,
  lastOrderAt: string | null,
  ordersCount: number,
): number | null {
  if (ordersCount < 2 || !lastOrderAt) return null;
  const start = Date.parse(createdAt);
  const end = Date.parse(lastOrderAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return null;
  }
  const days = Math.round((end - start) / (ordersCount - 1) / 86_400_000);
  return days >= 0 ? days : null;
}

export function CustomerEditView({
  copy,
  customerId,
  locale,
}: CustomerEditViewProps) {
  const router = useLocalizedRouter();
  const reportingTz = useUserTimezone();
  const filters = useMemo(() => getFilterCopy(locale), [locale]);

  const {
    data,
    loading,
    error,
    reload,
    mutate,
  } = useCachedQuery(
    QUERY_KEYS.customer(customerId),
    () => fetchCustomer(customerId),
    { staleMs: 45_000 },
  );

  const {
    data: ordersData,
    loading: ordersLoading,
    error: ordersError,
    reload: reloadOrders,
  } = useCachedQuery(
    QUERY_KEYS.customerOrders(customerId),
    () => fetchOrdersList({ customerId }),
    { staleMs: 45_000 },
  );

  const [tab, setTab] = useState<CustomerEditTabKey>("orders");
  const [page, setPage] = useState(1);
  const [activityPage, setActivityPage] = useState(1);
  const [activityKind, setActivityKind] = useState<ActivityKindFilter>("all");
  const [activityPeriod, setActivityPeriod] = useState<PeriodKey>("all");
  const [orderPeriod, setOrderPeriod] = useState<PeriodKey>("7d");
  const [orderStatus, setOrderStatus] = useState<OrdersStatusFilter>("all");
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const [pendingAction, setPendingAction] = useState<CustomerActionKey | null>(
    null,
  );
  const [saving, setSaving] = useState(false);

  const {
    data: activityData,
    loading: activityLoading,
    error: activityError,
    reload: reloadActivity,
  } = useCachedQuery(
    QUERY_KEYS.customerActivity(
      customerId,
      activityKind,
      activityPeriod,
      activityPage,
    ),
    () =>
      fetchCustomerActivity(customerId, {
        kind: activityKind,
        period: activityPeriod,
        page: activityPage,
        page_size: ACTIVITY_PAGE_SIZE,
      }),
    { staleMs: 45_000 },
  );

  const orders = ordersData?.items ?? [];
  const filteredOrders = useMemo(
    () =>
      orders.filter((order) => {
        if (
          !withinPeriodInTimezone(order.created_at, orderPeriod, reportingTz)
        ) {
          return false;
        }
        if (orderStatus === "all") return true;
        return normalizeOrderStatus(order.status) === orderStatus;
      }),
    [orders, orderPeriod, orderStatus],
  );
  const paged = useMemo(
    () => paginateItems(filteredOrders, page, PAGE_SIZE),
    [filteredOrders, page],
  );

  const activities = activityData?.items ?? [];
  const activityTotal = activityData?.total ?? 0;
  const activityPageCount = Math.max(
    1,
    Math.ceil(activityTotal / ACTIVITY_PAGE_SIZE),
  );
  const activityFrom =
    activityTotal > 0 ? (activityPage - 1) * ACTIVITY_PAGE_SIZE + 1 : 0;
  const activityTo = Math.min(
    activityPage * ACTIVITY_PAGE_SIZE,
    activityTotal,
  );

  const periodOptions = useMemo(
    () => PERIOD_ORDER.map((value) => ({ value, label: filters.periods[value] })),
    [filters.periods],
  );

  const kindOptions = useMemo(
    () => [
      { value: "all", label: copy.activity.allKinds },
      ...CUSTOMER_ACTIVITY_KIND_ORDER.map((value) => ({
        value,
        label: copy.activity.kinds[value],
      })),
    ],
    [copy.activity.allKinds, copy.activity.kinds],
  );

  const kindButtonLabel =
    activityKind === "all"
      ? copy.activity.allKinds
      : copy.activity.kinds[activityKind];

  const orderStatusOptions = useMemo(
    () => [
      { value: "all", label: copy.orders.statusAll },
      ...ORDER_STATUS_ORDER.map((value) => ({
        value,
        label: copy.orderStatuses[value],
      })),
    ],
    [copy.orderStatuses, copy.orders.statusAll],
  );

  const orderStatusButtonLabel =
    orderStatus === "all"
      ? `${filters.statusPrefix}${copy.orders.statusAll}`
      : `${filters.statusPrefix}${copy.orderStatuses[orderStatus]}`;

  useEffect(() => {
    setPage(1);
    setActivityPage(1);
    setActivityKind("all");
    setActivityPeriod("all");
    setOrderPeriod("7d");
    setOrderStatus("all");
    setPendingAction(null);
    setSaving(false);
  }, [customerId]);

  useEffect(() => {
    setActivityPage(1);
  }, [activityKind, activityPeriod]);

  useEffect(() => {
    setPage(1);
  }, [orderPeriod, orderStatus]);

  const isBlocked = Boolean(data?.is_blocked);
  const isFrozen = Boolean(data?.is_frozen);
  const visibleActions: CustomerActionKey[] = !data
    ? []
    : isBlocked
      ? ["unblock"]
      : isFrozen
        ? ["unfreeze"]
        : ["freeze", "block"];

  const onConfirmAction = useCallback(async () => {
    if (!pendingAction || saving) return;
    const body: CustomerPatchRequest =
      pendingAction === "freeze"
        ? { is_frozen: true }
        : pendingAction === "unfreeze"
          ? { is_frozen: false }
          : pendingAction === "block"
            ? { is_blocked: true }
            : { is_blocked: false };

    setSaving(true);
    try {
      const updated = await patchCustomer(customerId, body);
      mutate(updated);
      invalidateQueryCache(QUERY_KEYS.customers);
      showToast(copy.confirm[pendingAction].success, "success");
      setPendingAction(null);
    } catch {
      showToast(copy.actions.failed, "error");
    } finally {
      setSaving(false);
    }
  }, [
    copy.actions.failed,
    copy.confirm,
    customerId,
    mutate,
    pendingAction,
    saving,
  ]);

  const pendingDanger =
    pendingAction === "block" ||
    pendingAction === "freeze" ||
    pendingAction === "unblock";

  const headerTitle = data
    ? copy.titleWithId.replace("{id}", String(customerId))
    : null;
  useSetDashboardPageTitle(headerTitle);

  const renderActionButtons = () =>
    data && visibleActions.length > 0 ? (
      <>
        {visibleActions.map((action) => (
          <Button
            key={action}
            type="button"
            variant={
              action === "block" || action === "unblock" ? "danger" : "outline"
            }
            className="h-10 min-h-10 shrink-0 rounded-full px-4 text-sm"
            disabled={saving}
            onClick={() => setPendingAction(action)}
          >
            {copy.actions[action]}
          </Button>
        ))}
      </>
    ) : null;

  useSetDashboardHeaderActions(renderActionButtons());

  if (loading && !data) {
    return <DashboardPageSkeleton label="Loading customer" />;
  }

  if (error && !data) {
    const notFound =
      error instanceof ApiError &&
      (error.code === "CUSTOMER_NOT_FOUND" || error.status === 404);
    return (
      <QueryError
        error={notFound ? new Error(copy.notFound) : error}
        onRetry={() => void reload()}
      />
    );
  }

  if (!data) {
    return (
      <QueryError
        error={new Error(copy.loadFailed)}
        onRetry={() => void reload()}
      />
    );
  }

  const customerStatus = data.status as CustomerStatusKey;
  const displayName =
    data.display_name ||
    [data.first_name, data.last_name].filter(Boolean).join(" ") ||
    "—";
  const username =
    data.username?.replace(/^@+/, "").trim() || "—";
  const phone = data.phone?.trim() || copy.info.phoneEmpty;
  const device = data.last_session?.device_label?.trim() || "—";
  const isOnline = Boolean(data.presence?.online);
  const lastLogin = isOnline
    ? null
    : formatLocaleDateTime(data.presence?.last_seen_at, locale, {
        timeZone: reportingTz,
      }) || "—";
  const joinedAt =
    formatLocaleDate(data.created_at, locale, { timeZone: reportingTz }) || "—";
  const locationRaw = data.last_session?.location?.trim() || "";
  const location = locationRaw
    ? localizePlace(locationRaw, locale)
    : copy.info.locationEmpty;
  const statusLabel =
    copy.statuses[customerStatus] ?? data.status;

  const avg = avgCheck(data.total_spent, data.orders_count);
  const frequency = frequencyDays(
    data.created_at,
    data.last_order_at,
    data.orders_count,
  );

  const stats = [
    {
      key: "orders",
      label: copy.stats.orders,
      value: String(data.orders_count),
    },
    {
      key: "spent",
      label: copy.stats.spent,
      value: `${formatUzs(data.total_spent)}${copy.currencySuffix}`,
    },
    {
      key: "avg",
      label: copy.stats.avgCheck,
      value: avg
        ? `${formatUzs(avg)}${copy.currencySuffix}`
        : copy.stats.empty,
    },
    {
      key: "frequency",
      label: copy.stats.frequency,
      value:
        frequency != null
          ? copy.stats.frequencyUnit.replace("{days}", String(frequency))
          : copy.stats.empty,
    },
  ] as const;

  return (
    <div className="flex flex-col gap-4 overflow-x-hidden">
      {visibleActions.length > 0 ? (
        <DetailPageActions className="lg:hidden" aria-label={copy.title}>
          {renderActionButtons()}
        </DetailPageActions>
      ) : null}
      <div className="flex flex-col gap-4 xl:grid xl:grid-cols-[minmax(0,1.55fr)_minmax(0,22rem)] xl:items-start">
        <div className="order-2 grid grid-cols-2 gap-3 lg:grid-cols-4 xl:order-none xl:col-start-1">
          {stats.map((stat) => (
            <div
              key={stat.key}
              className="rounded-2xl bg-surface p-4 transition-colors duration-200"
            >
              <p className="text-xs font-medium text-muted">{stat.label}</p>
              <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-ink sm:text-2xl">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        <div className="order-1 grid gap-4 sm:grid-cols-2 sm:items-stretch xl:order-none xl:col-start-2 xl:row-span-2 xl:flex xl:flex-col xl:sticky xl:top-0 xl:self-start">
          <Section title={copy.profile.title} className="h-full">
            <div className="divide-y divide-border">
              <InfoRow label={copy.profile.name} value={displayName} />
              <InfoRow label={copy.profile.username} value={username} />
              <div className="flex items-center justify-between gap-3 py-2.5 last:pb-0">
                <span className="text-xs font-medium text-muted">
                  {copy.profile.status}
                </span>
                <span
                  className={cn(
                    "inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-semibold",
                    statusTone[customerStatus],
                  )}
                >
                  {statusLabel}
                </span>
              </div>
            </div>
          </Section>

          <Section title={copy.info.title} className="h-full">
            <div className="divide-y divide-border">
              <InfoRow label={copy.info.phone} value={phone} />
              <InfoRow label={copy.info.device} value={device} />
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-xs font-medium text-muted">
                  {copy.info.lastLogin}
                </span>
                {isOnline ? (
                  <span
                    className={cn(
                      "inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-semibold",
                      "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
                    )}
                  >
                    {copy.sessions.activeBadge}
                  </span>
                ) : (
                  <span className="text-sm tabular-nums text-ink">
                    {lastLogin}
                  </span>
                )}
              </div>
              <InfoRow label={copy.info.joined} value={joinedAt} />
              <InfoRow label={copy.info.location} value={location} />
            </div>
          </Section>
        </div>

        <section className="order-3 rounded-2xl bg-surface p-4 sm:p-5 xl:order-none xl:col-start-1">
          <div
            className="mb-4 flex gap-1 overflow-x-auto border-b border-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="tablist"
          aria-label="Customer sections"
        >
          {TABS.map((key) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(key)}
                className={cn(
                  "relative h-10 shrink-0 px-3 text-sm font-medium transition-colors",
                  active ? "text-ink" : "text-muted hover:text-ink",
                )}
              >
                {copy.tabs[key]}
                {active ? (
                  <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-accent" />
                ) : null}
              </button>
            );
          })}
        </div>

        {tab === "sessions" ? (
          <CustomerSessionsTable
            copy={copy}
            customerId={customerId}
            locale={locale}
          />
        ) : tab === "orders" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-ink sm:text-base">
                {copy.orders.title}
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <FilterMenu
                  label={filters.periods[orderPeriod]}
                  sheetTitle={filters.sheetPeriod}
                  value={orderPeriod}
                  options={periodOptions}
                  open={openMenu === "orderPeriod"}
                  onOpenChange={(next) =>
                    setOpenMenu(next ? "orderPeriod" : null)
                  }
                  onChange={(value) => setOrderPeriod(value as PeriodKey)}
                  align="end"
                  buttonClassName="bg-inset"
                />
                <FilterMenu
                  label={orderStatusButtonLabel}
                  sheetTitle={filters.sheetStatus}
                  value={orderStatus}
                  options={orderStatusOptions}
                  open={openMenu === "orderStatus"}
                  onOpenChange={(next) =>
                    setOpenMenu(next ? "orderStatus" : null)
                  }
                  onChange={(value) =>
                    setOrderStatus(value as OrdersStatusFilter)
                  }
                  align="end"
                  buttonClassName="bg-inset"
                />
              </div>
            </div>

            {ordersLoading && !ordersData ? (
              <TableRowsSkeleton rows={4} />
            ) : ordersError && !ordersData ? (
              <QueryError
                error={
                  ordersError instanceof Error
                    ? ordersError
                    : new Error(copy.orders.loadFailed)
                }
                onRetry={() => void reloadOrders()}
              />
            ) : filteredOrders.length === 0 ? (
              <TableEmptyState
                icon={ShoppingBag}
                title={copy.orders.empty}
                description={copy.orders.emptyDescription}
                className="bg-transparent px-0 py-10"
              />
            ) : (
              <>
                <MobileTableCardList tone="inset">
                  {paged.items.map((order) => {
                    const rowStatus = normalizeOrderStatus(order.status);
                    const Icon = OrderStatusIcon[rowStatus] ?? Clock3;
                    const statusLabel =
                      copy.orderStatuses[rowStatus] ??
                      copy.orderStatuses.assembling;
                    const itemsCount = (order.products ?? []).reduce(
                      (sum, product) => sum + product.qty,
                      0,
                    );
                    return (
                      <MobileTableCard
                        key={order.id}
                        title={formatMobileCardTitle(
                          copy.orders.cardTitle,
                          order.number,
                        )}
                        onClick={() =>
                          router.push(`/dashboard/orders/${order.id}`)
                        }
                      >
                        <MobileTableDetailRow
                          label={copy.orders.columns.number}
                          value={
                            <span className="font-semibold tabular-nums">
                              {formatOrderRef(order.number)}
                            </span>
                          }
                        />
                        <MobileTableDetailRow
                          label={copy.orders.columns.date}
                          value={
                            formatLocaleDate(order.created_at, locale, {
                              timeZone: reportingTz,
                            }) || "—"
                          }
                        />
                        <MobileTableDetailRow
                          label={copy.orders.columns.items}
                          value={copy.orders.columns.itemsCount.replace(
                            "{count}",
                            String(itemsCount),
                          )}
                        />
                        <MobileTableDetailRow
                          label={copy.orders.columns.total}
                          value={
                            <span className="font-semibold tabular-nums">
                              {formatUzs(order.total)}
                              {copy.currencySuffix}
                            </span>
                          }
                        />
                        <MobileTableDetailRow
                          label={copy.orders.columns.status}
                          value={
                            <span
                              className={cn(
                                "inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold",
                                orderStatusTone[rowStatus],
                              )}
                            >
                              <Icon
                                className="h-3.5 w-3.5"
                                strokeWidth={2.25}
                                aria-hidden
                              />
                              {statusLabel}
                            </span>
                          }
                        />
                      </MobileTableCard>
                    );
                  })}
                </MobileTableCardList>
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs font-medium text-muted">
                        <th className="pb-3 pr-3 font-medium">
                          {copy.orders.columns.number}
                        </th>
                        <th className="pb-3 pr-3 font-medium">
                          {copy.orders.columns.date}
                        </th>
                        <th className="pb-3 pr-3 font-medium">
                          {copy.orders.columns.items}
                        </th>
                        <th className="pb-3 pr-3 font-medium">
                          {copy.orders.columns.total}
                        </th>
                        <th className="pb-3 font-medium">
                          {copy.orders.columns.status}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {paged.items.map((order) => {
                        const rowStatus = normalizeOrderStatus(order.status);
                        const Icon = OrderStatusIcon[rowStatus] ?? Clock3;
                        const statusLabel =
                          copy.orderStatuses[rowStatus] ??
                          copy.orderStatuses.assembling;
                        const itemsCount = (order.products ?? []).reduce(
                          (sum, product) => sum + product.qty,
                          0,
                        );
                        return (
                          <tr
                            key={order.id}
                            className="cursor-pointer transition-colors hover:bg-inset/40"
                            onClick={() =>
                              router.push(`/dashboard/orders/${order.id}`)
                            }
                          >
                            <td className="py-3.5 pr-3 text-sm font-semibold tabular-nums text-ink">
                              {formatOrderRef(order.number)}
                            </td>
                            <td className="py-3.5 pr-3 text-sm text-muted">
                              {formatLocaleDate(order.created_at, locale, {
                                timeZone: reportingTz,
                              }) ||
                                "—"}
                            </td>
                            <td className="py-3.5 pr-3 text-sm text-muted">
                              {copy.orders.columns.itemsCount.replace(
                                "{count}",
                                String(itemsCount),
                              )}
                            </td>
                            <td className="py-3.5 pr-3 text-sm font-semibold tabular-nums text-ink">
                              {formatUzs(order.total)}
                              {copy.currencySuffix}
                            </td>
                            <td className="py-3.5">
                              <span
                                className={cn(
                                  "inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold",
                                  orderStatusTone[rowStatus],
                                )}
                              >
                                <Icon
                                  className="h-3.5 w-3.5"
                                  strokeWidth={2.25}
                                  aria-hidden
                                />
                                {statusLabel}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  page={paged.page}
                  pageCount={paged.pageCount}
                  total={paged.total}
                  showing={formatShowingLabel(
                    copy.orders.showing,
                    copy.orders.showingTotal,
                    paged,
                  )}
                  onPageChange={setPage}
                  controlsTone="inset"
                />
              </>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-ink sm:text-base">
                {copy.activity.title}
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <FilterMenu
                  label={kindButtonLabel}
                  sheetTitle={filters.sheetKind}
                  value={activityKind}
                  options={kindOptions}
                  open={openMenu === "kind"}
                  onOpenChange={(next) => setOpenMenu(next ? "kind" : null)}
                  onChange={(value) =>
                    setActivityKind(value as ActivityKindFilter)
                  }
                  align="end"
                  buttonClassName="bg-inset"
                />
                <FilterMenu
                  label={filters.periods[activityPeriod]}
                  sheetTitle={filters.sheetPeriod}
                  value={activityPeriod}
                  options={periodOptions}
                  open={openMenu === "period"}
                  onOpenChange={(next) => setOpenMenu(next ? "period" : null)}
                  onChange={(value) => setActivityPeriod(value as PeriodKey)}
                  align="end"
                  buttonClassName="bg-inset"
                />
              </div>
            </div>

            {activityLoading && !activityData ? (
              <TableRowsSkeleton rows={5} />
            ) : activityError && !activityData ? (
              <QueryError
                error={
                  activityError instanceof Error
                    ? activityError
                    : new Error(copy.activity.loadFailed)
                }
                onRetry={() => void reloadActivity()}
              />
            ) : activities.length === 0 ? (
              <TableEmptyState
                icon={Clock3}
                title={copy.activity.empty}
                description={copy.activity.emptyDescription}
                className="bg-transparent px-0 py-10"
              />
            ) : (
              <>
                <CustomerActivityFeed
                  copy={copy}
                  items={activities}
                  locale={locale}
                />
                <TablePagination
                  page={activityData?.page ?? activityPage}
                  pageCount={activityPageCount}
                  total={activityTotal}
                  showing={formatShowingLabel(
                    copy.activity.showing,
                    copy.activity.showingTotal,
                    {
                      pageCount: activityPageCount,
                      total: activityTotal,
                      from: activityFrom,
                      to: activityTo,
                    },
                  )}
                  onPageChange={setActivityPage}
                  controlsTone="inset"
                />
              </>
            )}
          </div>
        )}
        </section>
      </div>

      <ConfirmModal
        open={pendingAction != null}
        title={pendingAction ? copy.confirm[pendingAction].title : ""}
        description={
          pendingAction ? copy.confirm[pendingAction].description : ""
        }
        confirmLabel={copy.actions.modalConfirm}
        cancelLabel={copy.actions.cancel}
        loading={saving}
        danger={pendingDanger}
        onConfirm={() => void onConfirmAction()}
        onClose={() => {
          if (!saving) setPendingAction(null);
        }}
      />
    </div>
  );
}
