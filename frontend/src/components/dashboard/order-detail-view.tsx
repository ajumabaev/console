"use client";

import {
  BadgeCheck,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock3,
  CreditCard,
  Package,
  Truck,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import { ConfirmModal } from "@/components/dashboard/confirm-modal";
import { ProductCoverThumb } from "@/components/dashboard/product-cover-thumb";
import {
  OrderDeliveryEditorModal,
  type OrderDeliveryEditorResult,
} from "@/components/dashboard/order-delivery-editor-modal";
import { ReceiptFloatingPreview } from "@/components/dashboard/receipt-floating-preview";
import {
  downloadOrderPaymentReceipt,
  fetchOrderPaymentReceiptObjectUrl,
} from "@/lib/api-queries";
import { useUserTimezone } from "@/components/dashboard/user-timezone-provider";
import { DetailPageActions } from "@/components/dashboard/detail-page-actions";
import {
  formatMobileCardTitle,
  MobileTableCard,
  MobileTableCardList,
  MobileTableDetailRow,
} from "@/components/dashboard/mobile-table-cards";
import { QueryError } from "@/components/dashboard/query-error";
import { TableEmptyState } from "@/components/dashboard/table-empty-state";
import { showToast } from "@/components/toast/toast-provider";
import { Button } from "@/components/ui/button";
import { useLocalizedRouter } from "@/components/ui/localized-link";
import { DashboardPageSkeleton } from "@/components/ui/skeleton";
import type {
  OrderDetailCopy,
  OrderTimelineStepKey,
} from "@/content/dashboard/order-detail";
import type { OrderStatusKey } from "@/content/dashboard/messages";
import { ApiError } from "@/lib/api-client";
import {
  fetchOrder,
  patchOrderDelivery,
  patchOrderStatus,
} from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import {
  useSetDashboardHeaderActions,
  useSetDashboardPageTitle,
} from "@/lib/dashboard-page-title";
import { formatTimelineDateTime, formatUzs } from "@/lib/format";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import {
  normalizeOrderStatus,
  ORDER_STATUS_TONE,
  ORDER_TIMELINE_STEPS,
  orderCancelAtIndex,
  orderCancelEventAt,
  orderTimelineActiveIndex,
  orderTimelineIndex,
} from "@/lib/order-status";
import { invalidateQueryCache, QUERY_KEYS } from "@/lib/query-cache";
import type { OrderDetail, OrderDetailItem, OrderStatus } from "@/types/api";
import type { Locale } from "@/types/landing";

type PrimaryActionKey = "confirm" | "assemble" | "toCourier" | "complete";

const NEXT_STATUS: Partial<
  Record<OrderStatusKey, { next: OrderStatus; action: PrimaryActionKey }>
> = {
  new: { next: "assembling", action: "confirm" },
  assembling: { next: "delivering", action: "toCourier" },
  delivering: { next: "completed", action: "complete" },
};

const TimelineStepIcon = {
  new: ClipboardList,
  confirmed: BadgeCheck,
  assembling: Package,
  delivering: Truck,
  completed: CheckCircle2,
} as const;

const LINE_SUCCESS = "bg-[color-mix(in_srgb,var(--success)_55%,transparent)]";
const LINE_ACCENT = "bg-[color-mix(in_srgb,var(--accent)_45%,transparent)]";
const LINE_DANGER = "bg-[color-mix(in_srgb,var(--danger)_45%,transparent)]";
const LINE_MUTED = "bg-border";

const StatusBadgeIcon = {
  new: Clock3,
  confirmed: Clock3,
  assembling: Clock3,
  delivering: Clock3,
  completed: Check,
  cancelled: X,
} as const;

type ConfirmKind = "forward" | "cancel";

type OrderDetailViewProps = {
  copy: OrderDetailCopy;
  orderId: number;
  locale: Locale;
  /** When set, the page renders this payload and does not call the shop order API. */
  preset?: OrderDetail | null;
  customerHref?: string;
  /** Replaces the client and delivery cards on the ops order page. */
  infoPanel?: ReactNode;
  /** Ops order page: product column title and badge value. */
  itemsColumnLabel?: string;
  renderItemValue?: (item: OrderDetailItem) => ReactNode;
  /** Premium orders show a period instead of a unit price and a quantity. */
  hideUnitPrice?: boolean;
  qtyLabel?: string;
  renderQty?: (item: OrderDetailItem) => ReactNode;
  /** Order-level discount badge, shown left of the line sum. */
  lineDiscount?: ReactNode;
  /** Replaces the shop status buttons on the ops order page. */
  headerActions?: ReactNode | null;
};

const OPS_TIMELINE_STEPS = ["new", "confirmed", "assembling", "completed"] as const;

function opsTimelineIndex(status: OrderStatus, active: boolean): number {
  if (status === "new") return active ? 1 : 0;
  if (status === "confirmed") return active ? 2 : 1;
  if (status === "assembling" || status === "delivering") return 2;
  if (status === "completed") return 3;
  return 0;
}

function opsCancelIndex(
  events: Array<{ status: string; from_status?: string | null }>,
): number {
  const index = orderCancelAtIndex(events);
  if (index <= 2) return index;
  if (index === 3) return 2;
  return 3;
}

function opsTimelineTitle(
  step: (typeof OPS_TIMELINE_STEPS)[number],
  current: boolean,
  locale: Locale,
): string {
  if (step === "confirmed" && current) {
    if (locale === "ru") return "Ожидает оплату";
    if (locale === "uz") return "To‘lov kutilmoqda";
    return "Pending payment";
  }
  const labels = {
    ru: { new: "Новый", confirmed: "Оплачен", assembling: "Обработка", completed: "Завершен" },
    en: { new: "New", confirmed: "Paid", assembling: "Processing", completed: "Completed" },
    uz: { new: "Yangi", confirmed: "To‘langan", assembling: "Qayta ishlanmoqda", completed: "Yakunlangan" },
  } as const;
  const table = locale === "ru" ? labels.ru : locale === "uz" ? labels.uz : labels.en;
  return table[step];
}

function isZeroMoney(value: string | null | undefined): boolean {
  const digits = (value ?? "").replace(/\D/g, "");
  return !digits || /^0+$/.test(digits);
}

function deliveryMetaValue(
  value: string | null | undefined,
  empty: string,
): string {
  const trimmed = (value ?? "").trim();
  return trimmed || empty;
}

function formatDeliveryMethod(
  value: string | null | undefined,
  methods: Record<string, string>,
  empty: string,
): string {
  const raw = (value ?? "").trim();
  if (!raw) return empty;
  const key = raw.toLowerCase();
  return methods[key] || raw;
}

function formatPaymentMethod(
  value: string | null | undefined,
  methods: Record<string, string>,
  empty: string,
): string {
  return formatDeliveryMethod(value, methods, empty);
}

const PAYMENT_CARD_TONE =
  "bg-[color-mix(in_srgb,#3b82f6_16%,transparent)] text-[#2563eb] dark:text-[#60a5fa]";

function paymentBadgeIcon(status: string) {
  if (status === "succeeded" || status === "paid") return Check;
  if (status === "failed" || status === "cancelled") return X;
  return Clock3;
}

const PAYMENT_STATUS_TONE: Record<string, string> = {
  pending:
    "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  succeeded:
    "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  paid: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  failed: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
  cancelled: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
};

function paymentStatusLabel(
  value: string | null | undefined,
  statuses: Record<string, string>,
  empty: string,
): string {
  const raw = (value ?? "").trim().toLowerCase();
  if (!raw) return empty;
  return statuses[raw] || raw;
}

function Section({
  title,
  children,
  className,
  action,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "flex flex-col rounded-2xl bg-surface p-4 sm:p-5",
        className,
      )}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink sm:text-base">{title}</h2>
        {action}
      </div>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}

function formatFiat(amount: string | null | undefined): string {
  const [whole, frac = ""] = (amount || "0").trim().split(".");
  const grouped = formatUzs(whole || "0");
  const tail = frac.replace(/\D/g, "").slice(0, 2);
  if (!tail || /^0+$/.test(tail)) return grouped;
  return `${grouped}.${tail.padEnd(2, "0")}`;
}

function MetaRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0">
      <span className="text-xs font-medium text-muted">{label}</span>
      <div className="max-w-[65%] text-right text-sm text-ink">{value}</div>
    </div>
  );
}

function statusEventAt(
  events: Array<{ status: string; at: string; from_status?: string | null }>,
  status: OrderStatus | OrderTimelineStepKey,
): string | null {
  const match = events.find((event) => event.status === status);
  if (match?.at) return match.at;
  if (status === "confirmed") {
    const confirmed = events.find((event) => event.status === "confirmed");
    if (confirmed?.at) return confirmed.at;
    const assembling = events.find((event) => event.status === "assembling");
    if (assembling?.at) return assembling.at;
  }
  return null;
}

function isCourierDeliveryMethod(method: string | null | undefined): boolean {
  const key = (method ?? "").trim().toLowerCase();
  return key === "courier" || key === "delivery" || key === "standard";
}

function formatDeliveryCostLabel(
  delivery: OrderDetail["delivery"],
  copy: OrderDetailCopy,
): string {
  if (delivery.cost_unknown) return copy.delivery.costUnknown;
  if (isZeroMoney(delivery.cost)) return copy.delivery.costFree;
  return `${formatUzs(delivery.cost)}${copy.currencySuffix}`;
}

function formatPendingDeliveryCost(
  result: OrderDeliveryEditorResult,
  copy: OrderDetailCopy,
): string {
  if (result.mode === "unknown") return copy.delivery.costUnknown;
  if (result.mode === "free") return copy.delivery.costFree;
  return `${formatUzs(result.price)}${copy.currencySuffix}`;
}

export function OrderDetailView({
  copy,
  orderId,
  locale,
  preset = null,
  customerHref,
  infoPanel,
  itemsColumnLabel,
  renderItemValue,
  hideUnitPrice = false,
  qtyLabel,
  renderQty,
  lineDiscount,
  headerActions,
}: OrderDetailViewProps) {
  const router = useLocalizedRouter();
  const reportingTz = useUserTimezone();
  const {
    data: remoteData,
    loading: remoteLoading,
    error: remoteError,
    reload,
    mutate,
  } = useCachedQuery(
    preset ? null : QUERY_KEYS.order(orderId),
    () => fetchOrder(orderId),
    { staleMs: 45_000 },
  );
  const data = preset ?? remoteData;
  const loading = preset ? false : remoteLoading;
  const error = preset ? null : remoteError;
  const [confirmKind, setConfirmKind] = useState<ConfirmKind | null>(null);
  const [saving, setSaving] = useState(false);
  const [receiptPreviewOpen, setReceiptPreviewOpen] = useState(false);
  const [receiptImageSrc, setReceiptImageSrc] = useState<string | null>(null);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptImageError, setReceiptImageError] = useState(false);
  const [receiptDownloading, setReceiptDownloading] = useState(false);
  const [receiptForceDownload, setReceiptForceDownload] = useState(false);
  const [deliveryEditor, setDeliveryEditor] = useState<"edit" | "complete" | null>(
    null,
  );
  const [deliverySaving, setDeliverySaving] = useState(false);
  const [pendingCompleteDelivery, setPendingCompleteDelivery] =
    useState<OrderDeliveryEditorResult | null>(null);
  const headerTitle = data
    ? copy.titleWithNumber.replace(
        "{number}",
        data.number.trim().replace(/^[#№]+/u, ""),
      )
    : null;
  useSetDashboardPageTitle(headerTitle);

  useEffect(() => {
    setConfirmKind(null);
    setSaving(false);
    setDeliveryEditor(null);
    setPendingCompleteDelivery(null);
    setDeliverySaving(false);
    setReceiptPreviewOpen(false);
    setReceiptImageSrc(null);
    setReceiptImageError(false);
    setReceiptLoading(false);
    setReceiptDownloading(false);
    setReceiptForceDownload(false);
  }, [orderId]);

  const receiptPreviewableFromApi = data?.payment?.receipt_previewable;
  const shouldPrefetchReceipt =
    Boolean(data?.payment?.has_receipt) && receiptPreviewableFromApi !== false;

  useEffect(() => {
    if (!shouldPrefetchReceipt) {
      setReceiptImageSrc(null);
      setReceiptImageError(false);
      setReceiptPreviewOpen(false);
      setReceiptLoading(false);
      return;
    }

    if (!data?.payment?.has_receipt) {
      setReceiptImageSrc(null);
      setReceiptImageError(false);
      setReceiptPreviewOpen(false);
      setReceiptLoading(false);
      return;
    }

    let cancelled = false;
    setReceiptLoading(true);
    setReceiptImageError(false);
    void fetchOrderPaymentReceiptObjectUrl(orderId)
      .then((url) => {
        if (cancelled) return;
        setReceiptImageSrc(url);
      })
      .catch(() => {
        if (!cancelled) {
          setReceiptImageSrc(null);
          if (receiptPreviewableFromApi !== true) {
            setReceiptForceDownload(true);
          }
        }
      })
      .finally(() => {
        if (!cancelled) setReceiptLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    data?.payment?.has_receipt,
    orderId,
    receiptPreviewableFromApi,
    shouldPrefetchReceipt,
  ]);

  const downloadPaymentReceipt = useCallback(async () => {
    if (!data?.payment?.has_receipt || receiptDownloading) return;
    setReceiptDownloading(true);
    try {
      await downloadOrderPaymentReceipt(orderId);
    } catch {
      showToast(copy.payment.receiptLoadFailed, "error");
    } finally {
      setReceiptDownloading(false);
    }
  }, [copy.payment.receiptLoadFailed, data?.payment?.has_receipt, orderId, receiptDownloading]);

  const openPaymentReceipt = useCallback(async () => {
    if (!data?.payment?.has_receipt) return;
    setReceiptPreviewOpen(true);
    setReceiptImageError(false);
    if (receiptImageSrc || receiptLoading) return;
    setReceiptLoading(true);
    try {
      const url = await fetchOrderPaymentReceiptObjectUrl(orderId);
      setReceiptImageSrc(url);
    } catch {
      setReceiptPreviewOpen(false);
      setReceiptForceDownload(true);
      showToast(copy.payment.receiptLoadFailed, "error");
    } finally {
      setReceiptLoading(false);
    }
  }, [
    copy.payment.receiptLoadFailed,
    data?.payment?.has_receipt,
    orderId,
    receiptImageSrc,
    receiptLoading,
  ]);

  const statusAtByKey = useMemo(() => {
    const map = new Map<string, string>();
    for (const event of data?.status_events ?? []) {
      if (!map.has(event.status)) {
        map.set(event.status, event.at);
      }
    }
    return map;
  }, [data?.status_events]);

  const status = data ? normalizeOrderStatus(data.status) : null;
  const primary = status ? (NEXT_STATUS[status] ?? null) : null;
  const canCancel =
    status != null && status !== "completed" && status !== "cancelled";

  const onConfirmStatus = useCallback(async () => {
    if (!primary || saving) return;
    if (preset) {
      setConfirmKind(null);
      setPendingCompleteDelivery(null);
      return;
    }
    setSaving(true);
    try {
      let latest = data;
      if (
        primary.action === "complete" &&
        pendingCompleteDelivery &&
        isCourierDeliveryMethod(data?.delivery?.method)
      ) {
        latest = await patchOrderDelivery(orderId, {
          mode: pendingCompleteDelivery.mode,
          price: pendingCompleteDelivery.price,
        });
        mutate(latest);
      }
      const updated = await patchOrderStatus(orderId, { status: primary.next });
      mutate(updated);
      invalidateQueryCache(QUERY_KEYS.orders);
      showToast(copy.confirm[primary.action].success, "success");
      setConfirmKind(null);
      setPendingCompleteDelivery(null);
    } catch {
      showToast(copy.actions.failed, "error");
    } finally {
      setSaving(false);
    }
  }, [
    copy.actions.failed,
    copy.confirm,
    data,
    mutate,
    orderId,
    pendingCompleteDelivery,
    preset,
    primary,
    saving,
  ]);

  const onSaveOrderDelivery = useCallback(
    async (result: OrderDeliveryEditorResult) => {
      if (deliverySaving) return;
      if (preset) {
        setDeliveryEditor(null);
        return;
      }
      setDeliverySaving(true);
      try {
        const updated = await patchOrderDelivery(orderId, {
          mode: result.mode,
          price: result.price,
        });
        mutate(updated);
        invalidateQueryCache(QUERY_KEYS.orders);
        showToast(copy.delivery.editor.saved, "success");
        setDeliveryEditor(null);
      } catch {
        showToast(copy.delivery.editor.saveFailed, "error");
      } finally {
        setDeliverySaving(false);
      }
    },
    [
      copy.delivery.editor.saved,
      copy.delivery.editor.saveFailed,
      deliverySaving,
      mutate,
      orderId,
      preset,
    ],
  );

  const onDeliveryEditorSubmit = useCallback(
    (result: OrderDeliveryEditorResult) => {
      if (deliveryEditor === "complete") {
        setPendingCompleteDelivery(result);
        setDeliveryEditor(null);
        setConfirmKind("forward");
        return;
      }
      void onSaveOrderDelivery(result);
    },
    [deliveryEditor, onSaveOrderDelivery],
  );

  const openForwardConfirm = useCallback(() => {
    if (
      primary?.action === "complete" &&
      isCourierDeliveryMethod(data?.delivery?.method)
    ) {
      setDeliveryEditor("complete");
      return;
    }
    setConfirmKind("forward");
  }, [data?.delivery?.method, primary?.action]);

  const onCancelOrder = useCallback(async () => {
    if (!canCancel || saving) return;
    if (preset) {
      setConfirmKind(null);
      return;
    }
    setSaving(true);
    try {
      const updated = await patchOrderStatus(orderId, { status: "cancelled" });
      mutate(updated);
      invalidateQueryCache(QUERY_KEYS.orders);
      showToast(copy.confirm.cancel.success, "success");
      setConfirmKind(null);
    } catch {
      showToast(copy.actions.failed, "error");
    } finally {
      setSaving(false);
    }
  }, [canCancel, copy.actions.failed, copy.confirm.cancel.success, mutate, orderId, preset, saving]);

  const usingOpsActions = headerActions !== undefined;
  const hasActions = usingOpsActions ? Boolean(headerActions) : Boolean(primary || canCancel);
  const renderActionButtons = () =>
    usingOpsActions ? (
      headerActions
    ) : (
    hasActions ? (
      <>
        {primary ? (
          <Button
            type="button"
            variant="accent"
            className="h-10 min-h-10 shrink-0 rounded-full px-4 text-sm"
            disabled={saving}
            onClick={openForwardConfirm}
          >
            {copy.actions[primary.action]}
          </Button>
        ) : null}
        {canCancel ? (
          <Button
            type="button"
            variant="danger"
            className="h-10 min-h-10 shrink-0 rounded-full px-4 text-sm"
            disabled={saving}
            onClick={() => setConfirmKind("cancel")}
          >
            {copy.actions.cancelOrder}
          </Button>
        ) : null}
      </>
    ) : null);

  useSetDashboardHeaderActions(renderActionButtons());

  if (!data) {
    if (error) {
      const notFound =
        error instanceof ApiError &&
        (error.code === "ORDER_NOT_FOUND" || error.status === 404);
      return (
        <QueryError
          error={notFound ? new Error(copy.notFound) : error}
          onRetry={() => void reload()}
        />
      );
    }
    return <DashboardPageSkeleton label="Loading order" />;
  }

  if (!status) {
    return (
      <QueryError
        error={new Error(copy.loadFailed)}
        onRetry={() => void reload()}
      />
    );
  }

  const username = data.customer.username
    ? data.customer.username.replace(/^@+/, "")
    : "—";
  const phone = data.customer.phone?.trim() || copy.customer.phoneEmpty;
  const customerId = data.customer.id;
  const events = data.status_events ?? [];
  const cancelled = status === "cancelled";
  /** Pipeline freeze point when cancelled; otherwise live step index. */
  const cancelAt = cancelled ? orderCancelEventAt(events) : null;
  const timelineSteps = preset ? OPS_TIMELINE_STEPS : ORDER_TIMELINE_STEPS;
  const pipelineIndex = cancelled
    ? preset
      ? opsCancelIndex(events)
      : orderCancelAtIndex(events)
    : preset
      ? opsTimelineIndex(status, false)
      : orderTimelineIndex(status);
  const activeStepIndex = cancelled
    ? pipelineIndex
    : preset
      ? opsTimelineIndex(status, true)
      : orderTimelineActiveIndex(status);

  const formatStepDate = (step: OrderStatus | OrderTimelineStepKey) => {
    const at = statusAtByKey.get(step) ?? statusEventAt(events, step);
    if (!at) return null;
    return formatTimelineDateTime(at, locale, { timeZone: reportingTz }) || null;
  };

  const BadgeIcon = StatusBadgeIcon[status];
  const statusLabel = copy.statuses[status];
  const stageTitle =
    status !== "cancelled" ? copy.timeline[status] : null;
  const showStatusBadge = stageTitle == null || statusLabel !== stageTitle;

  const deliveryCostValue = formatDeliveryCostLabel(data.delivery, copy);
  const canEditDelivery =
    status === "delivering" && isCourierDeliveryMethod(data.delivery?.method);
  const forwardConfirmDescription =
    primary && confirmKind === "forward"
      ? (() => {
          const base = copy.confirm[primary.action].description;
          if (primary.action !== "complete" || !pendingCompleteDelivery) {
            return base;
          }
          const deliveryLine = copy.confirm.complete.deliveryLine.replace(
            "{cost}",
            formatPendingDeliveryCost(pendingCompleteDelivery, copy),
          );
          return `${base}\n\n${deliveryLine}`;
        })()
      : "";

  const renderCustomerCard = (className?: string) =>
    customerId > 0 ? (
      <button
        type="button"
        onClick={() => router.push(customerHref ?? `/dashboard/customers/${customerId}`)}
        className={cn(
          "flex h-full w-full flex-col rounded-2xl bg-surface p-4 text-left transition-colors hover:bg-inset/50 sm:p-5",
          className,
        )}
      >
        <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">
          {copy.customer.title}
        </h2>
        <div className="divide-y divide-border">
          <MetaRow
            label={copy.customer.name}
            value={data.customer.display_name || "—"}
          />
          <MetaRow label={copy.customer.username} value={username} />
          {preset ? null : <MetaRow label={copy.customer.phone} value={phone} />}
        </div>
      </button>
    ) : (
      <Section title={copy.customer.title} className={cn("h-full", className)}>
        <div className="divide-y divide-border">
          <MetaRow
            label={copy.customer.name}
            value={data.customer.display_name || "—"}
          />
          <MetaRow label={copy.customer.username} value={username} />
          {preset ? null : <MetaRow label={copy.customer.phone} value={phone} />}
        </div>
      </Section>
    );

  const renderDeliveryFields = () => {
    const details = data.delivery?.address_details;
    const detailRow = (label: string, value: string | null | undefined) => {
      const trimmed = (value ?? "").trim();
      if (!trimmed) return null;
      return <MetaRow key={label} label={label} value={trimmed} />;
    };
    return (
      <div className="divide-y divide-border">
        <MetaRow
          label={copy.delivery.method}
          value={formatDeliveryMethod(
            data.delivery?.method,
            copy.delivery.methods,
            copy.delivery.empty,
          )}
        />
        <MetaRow
          label={copy.delivery.address}
          value={deliveryMetaValue(
            details?.line1 || data.delivery?.address,
            copy.delivery.empty,
          )}
        />
        {detailRow(copy.delivery.detailApartment, details?.apartment)}
        {detailRow(copy.delivery.detailEntrance, details?.entrance)}
        {detailRow(copy.delivery.detailFloor, details?.floor)}
        {detailRow(copy.delivery.detailIntercom, details?.intercom_code)}
        {detailRow(copy.delivery.detailCourierComment, details?.courier_comment)}
        <MetaRow label={copy.delivery.cost} value={deliveryCostValue} />
        {data.delivery?.map_url ? (
          <MetaRow
            label={copy.delivery.map}
            value={
              <a
                href={data.delivery.map_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-full bg-inset px-3 py-1.5 text-sm font-medium text-ink transition-opacity hover:opacity-90"
              >
                {copy.payment.openTxn}
              </a>
            }
          />
        ) : null}
      </div>
    );
  };

  const renderDeliverySection = (className?: string) => (
    <Section
      title={copy.delivery.title}
      className={className}
      action={
        canEditDelivery ? (
          <Button
            type="button"
            variant="outline"
            className="h-8 rounded-full px-3 text-xs font-semibold"
            onClick={() => setDeliveryEditor("edit")}
          >
            {copy.delivery.edit}
          </Button>
        ) : null
      }
    >
      {renderDeliveryFields()}
    </Section>
  );

  const payment = data.payment ?? null;
  const paymentStatusKey = (payment?.status ?? "").trim().toLowerCase();
  const paymentStatusLabelText = payment
    ? paymentStatusLabel(payment.status, copy.payment.statuses, copy.payment.empty)
    : copy.payment.empty;
  const paymentMethodValue = payment
    ? formatPaymentMethod(payment.method, copy.payment.methods, copy.payment.empty)
    : copy.payment.empty;
  const paymentAmount = preset
    ? (payment?.amount ?? "0").trim().split(".")[0] || "0"
    : payment?.amount ?? "0";
  const paymentSumValue = payment
    ? `${formatUzs(paymentAmount)}${copy.currencySuffix}`
    : copy.payment.empty;
  const paymentDateValue = payment?.paid_at
    ? formatTimelineDateTime(payment.paid_at, locale, { timeZone: reportingTz }) ||
        copy.payment.empty
    : copy.payment.empty;
  const canOpenReceipt = Boolean(payment?.has_receipt);
  const receiptIsPreviewable =
    canOpenReceipt &&
    payment?.receipt_previewable !== false &&
    (payment?.receipt_previewable === true || !receiptForceDownload);

  const PaymentStatusIcon = paymentBadgeIcon(paymentStatusKey);

  const renderPaymentSection = (className?: string) => (
    <>
      <Section title={copy.payment.title} className={className}>
        <div className="divide-y divide-border">
          {preset ? (
            <MetaRow
              label={copy.payment.title}
              value={
                <span
                  className={cn(
                    "inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold",
                    PAYMENT_CARD_TONE,
                  )}
                >
                  <CreditCard className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden />
                  {paymentMethodValue}
                </span>
              }
            />
          ) : (
            <MetaRow
              label={copy.payment.status}
              value={
                payment && paymentStatusLabelText !== copy.payment.empty ? (
                  <span
                    className={cn(
                      "inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold",
                      PAYMENT_STATUS_TONE[paymentStatusKey] ??
                        "bg-inset text-muted",
                    )}
                  >
                    <PaymentStatusIcon className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden />
                    {paymentStatusLabelText}
                  </span>
                ) : (
                  copy.payment.empty
                )
              }
            />
          )}
          {preset ? (
            <MetaRow
              label={copy.payment.sum}
              value={<span className="font-semibold tabular-nums">{paymentSumValue}</span>}
            />
          ) : (
            <MetaRow label={copy.payment.method} value={paymentMethodValue} />
          )}
          {preset ? (
            <MetaRow
              label={copy.payment.status}
              value={
                payment && paymentStatusLabelText !== copy.payment.empty ? (
                  <span
                    className={cn(
                      "inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold",
                      PAYMENT_STATUS_TONE[paymentStatusKey] ??
                        "bg-inset text-muted",
                    )}
                  >
                    <PaymentStatusIcon className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden />
                    {paymentStatusLabelText}
                  </span>
                ) : (
                  copy.payment.empty
                )
              }
            />
          ) : (
            <MetaRow label={copy.payment.sum} value={paymentSumValue} />
          )}
          {preset ? null : (
            <MetaRow
              label={copy.payment.txn}
              value={
                canOpenReceipt ? (
                  <button
                    type="button"
                    disabled={
                      receiptIsPreviewable ? receiptLoading : receiptDownloading
                    }
                    className={cn(
                      "inline-flex items-center justify-center rounded-full bg-inset px-3 py-1.5 text-sm font-medium text-ink transition-opacity hover:opacity-90",
                    )}
                    onClick={() =>
                      void (receiptIsPreviewable
                        ? openPaymentReceipt()
                        : downloadPaymentReceipt())
                    }
                  >
                    {receiptIsPreviewable
                      ? copy.payment.openTxn
                      : copy.payment.downloadTxn}
                  </button>
                ) : (
                  copy.payment.empty
                )
              }
            />
          )}
          {paymentDateValue && paymentDateValue !== copy.payment.empty ? (
            <MetaRow label={copy.payment.date} value={paymentDateValue} />
          ) : null}
        </div>
      </Section>
      {receiptIsPreviewable ? (
      <ReceiptFloatingPreview
        open={receiptPreviewOpen}
        src={receiptImageSrc}
        loading={receiptLoading}
        imageError={receiptImageError}
        onImageError={() => setReceiptImageError(true)}
        onClose={() => setReceiptPreviewOpen(false)}
        closeLabel={copy.actions.cancel}
      />
      ) : null}
    </>
  );

  const renderStatusSection = () => {
    const steps = timelineSteps.map((step, index) => {
      // Cancelled: only the stage where cancel happened → red X.
      // Earlier stages stay green ✓ (already passed).
      const cancelHere = cancelled && index === pipelineIndex;
      const progressIndex = cancelled ? pipelineIndex : activeStepIndex;
      const done = cancelled
        ? index < pipelineIndex
        : status === "completed" || index < progressIndex;
      const current =
        !cancelled && status !== "completed" && index === progressIndex;
      const upcoming = !cancelHere && !done && !current;
      const dateLabel =
        cancelHere && cancelAt
          ? formatTimelineDateTime(cancelAt, locale, { timeZone: reportingTz })
          : formatStepDate(step);
      // Current step is in progress — never show its entered-at date.
      const awaitingPayment = Boolean(preset) && step === "confirmed" && current;
      const metaLabel = awaitingPayment
        ? null
        : current && preset && dateLabel
          ? dateLabel
          : current
            ? copy.statusBox.awaiting
            : done || cancelHere
              ? dateLabel
              : null;
      const isFirst = index === 0;
      const isLast = index === timelineSteps.length - 1;
      const StepIcon = TimelineStepIcon[step];
      const Icon = cancelHere ? X : done ? Check : StepIcon;
      const leftClass = isFirst
        ? "invisible"
        : cancelled
          ? index < pipelineIndex
            ? LINE_SUCCESS
            : index === pipelineIndex
              ? LINE_DANGER
              : LINE_MUTED
          : status === "completed" || index < progressIndex
            ? LINE_SUCCESS
            : index === progressIndex
              ? LINE_ACCENT
              : LINE_MUTED;
      const rightClass = isLast
        ? "invisible"
        : cancelled
          ? index < pipelineIndex
            ? LINE_SUCCESS
            : LINE_MUTED
          : status === "completed" || index < progressIndex
            ? LINE_SUCCESS
            : LINE_MUTED;
      const railClass = cancelled
        ? index < pipelineIndex
          ? LINE_SUCCESS
          : LINE_MUTED
        : status === "completed" || index < progressIndex
          ? LINE_SUCCESS
          : LINE_MUTED;
      const iconBoxClass = cn(
        "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
        cancelHere &&
          "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
        done &&
          "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
        current &&
          "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
        upcoming && "bg-inset text-muted",
      );
      const titleClass = cn(
        "text-sm font-medium",
        cancelHere
          ? "text-danger"
          : current
            ? "text-accent"
            : done
              ? "text-ink"
              : "text-muted",
      );
      const metaClass = cn(
        "text-xs text-muted",
        current ? "normal-case" : "tabular-nums",
      );

      return {
        step,
        isLast,
        leftClass,
        rightClass,
        railClass,
        iconBoxClass,
        titleClass,
        metaClass,
        metaLabel,
        Icon,
        iconStroke: cancelHere || done ? 2.25 : current ? 2 : 1.75,
        title:
          preset && (step === "new" || step === "confirmed" || step === "assembling" || step === "completed")
            ? opsTimelineTitle(step, current, locale)
            : copy.timeline[step],
      };
    });

    return (
      <Section
        title={copy.statusBox.title}
        action={
          showStatusBadge ? (
            <span
              className={cn(
                "inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold",
                ORDER_STATUS_TONE[status],
              )}
            >
              <BadgeIcon
                className="h-3.5 w-3.5"
                strokeWidth={2.25}
                aria-hidden
              />
              {statusLabel}
            </span>
          ) : null
        }
      >
        {/* Mobile (< sm): vertical — icon left, title + help stacked & centered to icon */}
        <ol className="flex flex-col sm:hidden">
          {steps.map((row) => {
            const Icon = row.Icon;
            return (
              <li key={`m-${row.step}`} className="flex flex-col">
                <div className="flex items-center gap-3">
                  <span className={row.iconBoxClass}>
                    <Icon
                      className="h-4 w-4"
                      strokeWidth={row.iconStroke}
                      aria-hidden
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={row.titleClass}>{row.title}</p>
                    {row.metaLabel ? (
                      <p className={cn(row.metaClass, "mt-0.5")}>
                        {row.metaLabel}
                      </p>
                    ) : null}
                  </div>
                </div>
                {!row.isLast ? (
                  <div className="flex w-10 justify-center" aria-hidden>
                    <span className={cn("h-4 w-0.5", row.railClass)} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>

        {/* sm+: horizontal timeline */}
        <ol className="hidden w-full sm:flex">
          {steps.map((row) => {
            const Icon = row.Icon;
            return (
              <li
                key={`d-${row.step}`}
                className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center"
              >
                <div className="flex w-full items-center">
                  <span
                    className={cn("h-0.5 flex-1", row.leftClass)}
                    aria-hidden
                  />
                  <span className={row.iconBoxClass}>
                    <Icon
                      className="h-4 w-4"
                      strokeWidth={row.iconStroke}
                      aria-hidden
                    />
                  </span>
                  <span
                    className={cn("h-0.5 flex-1", row.rightClass)}
                    aria-hidden
                  />
                </div>
                <span className={row.titleClass}>{row.title}</span>
                {row.metaLabel ? (
                  <span className={row.metaClass}>{row.metaLabel}</span>
                ) : null}
              </li>
            );
          })}
        </ol>
      </Section>
    );
  };

  const renderItemsSection = (beside = false) => (
    <Section
      title={
        data.items.length > 0
          ? copy.items.titleCount.replace(
              "{count}",
              String(data.items.length),
            )
          : copy.items.title
      }
    >
      {data.items.length === 0 ? (
        <TableEmptyState
          icon={Package}
          title={copy.items.empty}
          description={copy.items.emptyDescription}
          className="bg-transparent px-0 py-10"
        />
      ) : (
        <>
          <MobileTableCardList tone="inset" beside={beside}>
            {data.items.map((item, index) => {
              const sku = item.sku?.trim();
              return (
                <MobileTableCard
                  key={item.id}
                  title={
                    item.name.trim() ||
                    formatMobileCardTitle(copy.items.cardTitle, item.id)
                  }
                >
                  <MobileTableDetailRow
                    label={itemsColumnLabel ?? copy.items.product}
                    value={
                      renderItemValue ? (
                        renderItemValue(item)
                      ) : preset ? (
                        item.name
                      ) : (
                        <span>
                          {item.name}
                          <span className="mt-0.5 block text-xs tabular-nums text-muted">
                            {sku
                              ? `${copy.items.sku}: ${sku}`
                              : `${copy.items.sku}: —`}
                          </span>
                        </span>
                      )
                    }
                  />
                  {hideUnitPrice ? null : (
                    <MobileTableDetailRow
                      label={copy.items.unitPrice}
                      value={
                        <span className="tabular-nums">
                          {formatFiat(item.unit_price)}
                          {copy.currencySuffix}
                        </span>
                      }
                    />
                  )}
                  <MobileTableDetailRow
                    label={qtyLabel ?? copy.items.qty}
                    value={
                      <span className="tabular-nums">
                        {renderQty ? renderQty(item) : item.quantity}
                      </span>
                    }
                  />
                  <MobileTableDetailRow
                    label={copy.items.lineTotal}
                    value={
                      <span className="inline-flex items-center justify-end gap-2">
                        {index === 0 ? lineDiscount : null}
                        <span className="font-semibold tabular-nums">
                          {formatUzs((item.line_total || "0").split(".")[0] || "0")}
                          {copy.currencySuffix}
                        </span>
                      </span>
                    }
                  />
                </MobileTableCard>
              );
            })}
          </MobileTableCardList>
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-medium text-muted">
                  <th className="pb-3 pr-3 font-medium">{itemsColumnLabel ?? copy.items.product}</th>
                  {hideUnitPrice ? null : (
                    <th className="pb-3 pr-3 font-medium">
                      {copy.items.unitPrice}
                    </th>
                  )}
                  <th className="pb-3 pr-3 font-medium">{qtyLabel ?? copy.items.qty}</th>
                  <th className="pb-3 text-right font-medium">
                    {copy.items.lineTotal}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.items.map((item, index) => {
                  const sku = item.sku?.trim();
                  return (
                    <tr key={item.id}>
                      <td className="py-3.5 pr-3">
                        {renderItemValue ? (
                          renderItemValue(item)
                        ) : preset ? (
                          <p className="truncate text-sm font-medium text-ink">{item.name}</p>
                        ) : (
                          <div className="flex min-w-0 items-center gap-3">
                            <ProductCoverThumb
                              name={item.name}
                              coverUrl={item.image_url}
                              coverVariants={item.image_variants}
                              tone={item.tone}
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-ink">
                                {item.name}
                              </p>
                              <p className="mt-0.5 truncate text-xs tabular-nums text-muted">
                                {sku
                                  ? `${copy.items.sku}: ${sku}`
                                  : `${copy.items.sku}: —`}
                              </p>
                            </div>
                          </div>
                        )}
                      </td>
                      {hideUnitPrice ? null : (
                        <td className="py-3.5 pr-3 text-sm tabular-nums text-ink">
                          {formatFiat(item.unit_price)}
                          {copy.currencySuffix}
                        </td>
                      )}
                      <td className="py-3.5 pr-3 text-sm tabular-nums text-ink">
                        {renderQty ? renderQty(item) : item.quantity}
                      </td>
                      <td className="py-3.5 text-right text-sm font-semibold tabular-nums text-ink">
                        <span className="inline-flex items-center justify-end gap-2">
                          {index === 0 ? lineDiscount : null}
                          <span>
                            {formatUzs((item.line_total || "0").split(".")[0] || "0")}
                            {copy.currencySuffix}
                          </span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex items-center justify-between gap-4 border-t border-border pt-4 text-sm font-semibold">
            <span className="text-ink">{copy.items.total}</span>
            <span className="tabular-nums text-ink">
              {formatUzs((data.total || "0").split(".")[0] || "0")}
              {copy.currencySuffix}
            </span>
          </div>
        </>
      )}
    </Section>
  );

  return (
    <div className="flex flex-col gap-4 overflow-x-hidden">
      {hasActions ? (
        <DetailPageActions className="lg:hidden" aria-label={copy.title}>
          {renderActionButtons()}
        </DetailPageActions>
      ) : null}

      {/* Phone + sm: status → client|delivery → items | payment */}
      <div className="flex flex-col gap-4 xl:hidden">
        {renderStatusSection()}
        {infoPanel ?? (
          <div className="grid gap-4 sm:grid-cols-2 sm:items-stretch">
            {renderCustomerCard()}
            {renderDeliverySection("h-full")}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] sm:items-start">
          {/* Mobile: items last; sm+: items left of payment (1-col cards via beside) */}
          <div className="order-2 min-w-0 sm:order-1">
            {renderItemsSection(true)}
          </div>
          <div className="order-1 sm:order-2 sm:sticky sm:top-4 sm:self-start">
            {renderPaymentSection()}
          </div>
        </div>
      </div>

      {/* Desktop xl: status + items | sidebar meta */}
      <div className="hidden gap-4 xl:grid xl:grid-cols-[minmax(0,1.55fr)_minmax(0,22rem)] xl:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          {renderStatusSection()}
          {renderItemsSection()}
        </div>
        <div className="flex flex-col gap-4 xl:sticky xl:top-4 xl:self-start">
          {infoPanel ?? (
            <>
              {renderCustomerCard()}
              {renderDeliverySection()}
            </>
          )}
          {renderPaymentSection()}
        </div>
      </div>

      <ConfirmModal
        open={confirmKind === "forward" && primary != null}
        title={primary ? copy.confirm[primary.action].title : ""}
        description={forwardConfirmDescription}
        confirmLabel={copy.actions.modalConfirm}
        cancelLabel={copy.actions.cancel}
        loading={saving}
        danger={false}
        onConfirm={() => void onConfirmStatus()}
        onClose={() => {
          if (!saving) setConfirmKind(null);
        }}
      />
      {data ? (
        <OrderDeliveryEditorModal
          open={deliveryEditor !== null}
          copy={{
            title: copy.delivery.editor.title,
            tashkentOnly: copy.delivery.editor.tashkentOnly,
            modeFree: copy.delivery.editor.modeFree,
            modeFixed: copy.delivery.editor.modeFixed,
            modeUnknown: copy.delivery.editor.modeUnknown,
            price: copy.delivery.editor.price,
            currency: copy.delivery.editor.currency,
            priceRequired: copy.delivery.editor.priceRequired,
            fillData: copy.delivery.editor.fillData,
            primary:
              deliveryEditor === "complete"
                ? copy.delivery.editor.continue
                : copy.delivery.editor.save,
            cancel: copy.delivery.editor.cancel,
          }}
          delivery={data.delivery}
          allowUnknown={deliveryEditor === "edit"}
          submitting={deliverySaving}
          onSubmit={onDeliveryEditorSubmit}
          onClose={() => {
            if (!deliverySaving) setDeliveryEditor(null);
          }}
        />
      ) : null}

      <ConfirmModal
        open={confirmKind === "cancel"}
        title={copy.confirm.cancel.title}
        description={copy.confirm.cancel.description}
        confirmLabel={copy.actions.modalConfirm}
        cancelLabel={copy.actions.cancel}
        loading={saving}
        danger
        onConfirm={() => void onCancelOrder()}
        onClose={() => {
          if (!saving) setConfirmKind(null);
        }}
      />
    </div>
  );
}
