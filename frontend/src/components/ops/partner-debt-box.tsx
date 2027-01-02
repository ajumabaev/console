"use client";

import { useState } from "react";

import { showToast } from "@/components/toast/toast-provider";
import { Button } from "@/components/ui/button";
import { getPartnerCopy } from "@/content/partner";
import { apiErrorMessage } from "@/lib/api-error-message";
import { formatUzs } from "@/lib/format";
import { payOpsDebt } from "@/lib/ops-api";
import type { OpsDebtInvoice, OpsStats } from "@/types/ops";
import type { Locale } from "@/types/landing";

const CURRENCY: Record<Locale, string> = { en: "UZS", ru: "сум", uz: "so'm" };

export function PartnerDebtBox({
  stats,
  locale,
  retry,
  readOnly = false,
}: {
  stats: OpsStats;
  locale: Locale;
  retry: string;
  readOnly?: boolean;
}) {
  const copy = getPartnerCopy(locale);
  const [invoice, setInvoice] = useState<OpsDebtInvoice | null>(null);
  const [loading, setLoading] = useState(false);
  const money = (value: string) => `${formatUzs(value.split(".")[0] || "0")} ${CURRENCY[locale]}`;
  const { commission, debt } = stats;

  const pay = () => {
    setLoading(true);
    void payOpsDebt()
      .then(setInvoice)
      .catch((error: unknown) => showToast(apiErrorMessage(error, retry, copy.errors), "error"))
      .finally(() => setLoading(false));
  };

  const copyValue = (value: string) => {
    void navigator.clipboard.writeText(value).then(() => showToast(copy.copy, "success"));
  };

  const rows = invoice
    ? ([
        [copy.amount, money(invoice.amount_to_pay), invoice.amount_to_pay.split(".")[0]],
        [copy.card, invoice.card_number, invoice.card_number],
        [copy.holder, invoice.holder_name, ""],
      ] as const)
    : [];

  return (
    <div className="flex flex-col gap-4">
    <section className="rounded-2xl bg-surface p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-ink">{copy.commissions}</h2>
      <dl className="mt-3 divide-y divide-border text-xs">
        {(["stars", "premium", "gifts"] as const).map((key) => (
          <div key={key} className="flex justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
            <dt className="text-muted">{copy.rates[key]}</dt>
            <dd className="font-medium tabular-nums text-ink">{Number(commission[key])}%</dd>
          </div>
        ))}
      </dl>
    </section>
    <section className="rounded-2xl bg-surface p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-ink">{copy.debtTitle}</h2>
      <dl className="mt-3 divide-y divide-border text-xs">
        <div className="flex justify-between gap-2 py-2.5 first:pt-0">
          <dt className="text-muted">{copy.accrued}</dt>
          <dd className="font-medium tabular-nums text-ink">{money(debt.accrued)}</dd>
        </div>
        <div className="flex justify-between gap-2 py-2.5">
          <dt className="text-muted">{copy.paid}</dt>
          <dd className="font-medium tabular-nums text-ink">{money(debt.paid)}</dd>
        </div>
        <div className="flex items-end justify-between gap-2 py-2.5 last:pb-0">
          <dt className="text-muted">{copy.due}</dt>
          <dd className="text-lg font-semibold tabular-nums tracking-tight text-ink">{money(debt.due)}</dd>
        </div>
      </dl>
      {readOnly ? null : (
        <Button
          type="button"
          variant="accent"
          className="mt-3 h-10 w-full rounded-full text-sm"
          disabled={loading || Number(debt.due) <= 0}
          onClick={pay}
        >
          {copy.pay}
        </Button>
      )}
    </section>
      {invoice ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={copy.modalTitle}
          onClick={() => setInvoice(null)}
        >
          <div className="w-full max-w-sm rounded-2xl bg-surface p-5" onClick={(event) => event.stopPropagation()}>
            <h3 className="text-base font-semibold text-ink">{copy.modalTitle}</h3>
            <dl className="mt-4 space-y-3">
              {rows.map(([label, value, raw]) => (
                <div key={label} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <dt className="text-xs text-muted">{label}</dt>
                    <dd className="truncate text-sm font-semibold tabular-nums text-ink">{value}</dd>
                  </div>
                  {raw ? (
                    <button type="button" className="text-xs font-medium text-accent" onClick={() => copyValue(raw)}>
                      {copy.copy}
                    </button>
                  ) : null}
                </div>
              ))}
            </dl>
            <p className="mt-4 rounded-xl bg-inset p-3 text-xs font-medium text-ink">{copy.warning}</p>
            <p className="mt-2 text-xs text-muted">{copy.waiting}</p>
            <Button type="button" className="mt-4 h-10 w-full rounded-full text-sm" onClick={() => setInvoice(null)}>
              {copy.close}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
