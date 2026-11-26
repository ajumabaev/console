"use client";

import { dictionaries } from "@/market/lib/i18n";
import type { Order } from "@/market/lib/orders";
import {
  formatOrderEtaDate,
  parseBranchHoursRows,
  shouldShowOrderDelivery,
  shouldShowOrderEta,
} from "@/market/lib/orders";
import { useClientLocale } from "@/market/lib/use-client-locale";

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="shrink-0 font-sans text-[13px] font-normal tracking-body text-muted">
        {label}
      </span>
      <span className="min-w-0 text-right font-sans text-[13px] font-normal leading-relaxed tracking-body text-ink">
        {value}
      </span>
    </div>
  );
}

function HoursBlock({
  hoursText,
  titleClassName,
}: {
  hoursText: string;
  titleClassName: string;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const hoursRows = parseBranchHoursRows(hoursText);
  if (hoursRows.length === 0) return null;

  if (hoursRows.length === 1 && !hoursRows[0]!.label) {
    return <DetailRow label={t.orderBranchHours} value={hoursRows[0]!.value} />;
  }

  return (
    <div className="space-y-3">
      <p className={titleClassName}>{t.orderBranchHours}</p>
      <div className="space-y-3">
        {hoursRows.map((row) => (
          <DetailRow
            key={`${row.label}-${row.value}`}
            label={row.label || t.orderBranchHours}
            value={row.value}
          />
        ))}
      </div>
    </div>
  );
}

/** ETA + branch + hours — hidden on terminal statuses; ETA hidden when ready for pickup. */
export function OrderDeliveryStrip({ order }: { order: Order }) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  if (!shouldShowOrderDelivery(order)) return null;

  const delivery = order.delivery!;
  const showEta = shouldShowOrderEta(order);
  const etaLabel = showEta ? formatOrderEtaDate(delivery.eta_date, locale) : "";
  const branch = (delivery.branch_name || "").trim();
  const hours = (delivery.hours_text || "").trim();
  const rest = (delivery.rest_days || "").trim();
  if (!etaLabel && !branch && !hours && !rest) return null;

  return (
    <div className="border-y border-ink/10 py-4">
      <div className="space-y-3">
        {etaLabel ? <DetailRow label={t.orderArrivesOn} value={etaLabel} /> : null}
        {branch ? <DetailRow label={t.branchLabel} value={branch} /> : null}
        {hours ? (
          <HoursBlock
            hoursText={hours}
            titleClassName="font-sans text-[13px] font-medium tracking-body text-ink"
          />
        ) : null}
        {rest ? <DetailRow label={t.orderBranchRestDays} value={rest} /> : null}
      </div>
    </div>
  );
}

/** Same rows for order detail delivery section. */
export function OrderDeliveryInline({ order }: { order: Order }) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  if (!shouldShowOrderDelivery(order)) return null;

  const delivery = order.delivery!;
  const showEta = shouldShowOrderEta(order);
  const etaLabel = showEta ? formatOrderEtaDate(delivery.eta_date, locale) : "";
  const hours = (delivery.hours_text || "").trim();
  const rest = (delivery.rest_days || "").trim();
  if (!etaLabel && !hours && !rest) return null;

  return (
    <div className="mt-6 space-y-5 border-t border-ink/10 pt-6">
      {etaLabel ? <DetailRow label={t.orderArrivesOn} value={etaLabel} /> : null}
      {hours ? (
        <HoursBlock
          hoursText={hours}
          titleClassName="font-sans text-[15px] font-medium tracking-body text-ink"
        />
      ) : null}
      {rest ? <DetailRow label={t.orderBranchRestDays} value={rest} /> : null}
    </div>
  );
}
