"use client";

import { ActionSheet } from "@/market/components/drawers/action-sheet";
import { Button } from "@/market/components/ui/button";
import type { DeliveryBranch } from "@/market/lib/delivery";
import { dictionaries } from "@/market/lib/i18n";
import {
  formatCheckoutEtaLabel,
  parseBranchHoursRows,
  stripDistrictFromAddress,
} from "@/market/lib/orders";
import { useClientLocale } from "@/market/lib/use-client-locale";

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="shrink-0 font-sans text-[13px] font-normal tracking-wide text-muted">
        {label}
      </span>
      <span className="min-w-0 text-right font-sans text-[13px] font-normal leading-relaxed tracking-wide text-ink">
        {value}
      </span>
    </div>
  );
}

export function PickupBranchConfirmSheet({
  open,
  branch,
  onClose,
  onConfirm,
}: {
  open: boolean;
  branch: DeliveryBranch | null;
  onClose: () => void;
  onConfirm: (branch: DeliveryBranch) => void;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const hoursText = String(branch?.working_hours?.text || "").trim();
  const restDays = String(branch?.working_hours?.rest_days || "").trim();
  const hoursRows = parseBranchHoursRows(hoursText);
  const district = (branch?.district_name || "").trim();
  const address = stripDistrictFromAddress((branch?.address || "").trim(), district);
  const etaDate = formatCheckoutEtaLabel(locale);

  return (
    <ActionSheet open={open} onClose={onClose} title={t.pickupPointLabel}>
      {branch ? (
        <div className="space-y-6 pb-1">
          <div className="space-y-4">
            {address ? <DetailRow label={t.addressLabel} value={address} /> : null}
            {hoursRows.length > 0 ? (
              <div className="space-y-3">
                <p className="font-sans text-[13px] font-medium tracking-wide text-ink">
                  {t.orderBranchHours}
                </p>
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
            ) : null}
            {restDays ? <DetailRow label={t.orderBranchRestDays} value={restDays} /> : null}
            {!address && hoursRows.length === 0 ? (
              <p className="font-sans text-[13px] font-normal tracking-wide text-muted">
                {branch.name}
              </p>
            ) : null}
          </div>

          <div className="pt-1">
            <Button
              className="h-auto w-full flex-col gap-0.5 py-2.5 leading-none"
              onClick={() => onConfirm(branch)}
            >
              <span className="text-[13px] font-semibold">{t.pickupConfirmCta}</span>
              <span className="text-[10px] font-normal opacity-90">
                {t.orderArrivesOn} {etaDate}
              </span>
            </Button>
          </div>
        </div>
      ) : null}
    </ActionSheet>
  );
}
