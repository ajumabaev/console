"use client";

import { useMemo, useState } from "react";

import { FilterMenu } from "@/components/dashboard/filter-menu";
import { TrendChart } from "@/components/dashboard/trend-chart";
import { getFilterCopy } from "@/content/dashboard/filters";
import type { DashboardCopy } from "@/content/dashboard/messages";
import {
  PERIOD_ORDER,
  periodMaxDays,
  type PeriodKey,
} from "@/lib/table-filters";
import type { OverviewSalesChart } from "@/types/api";
import type { Locale } from "@/types/landing";

type SalesChartProps = {
  copy: DashboardCopy;
  locale: Locale;
  chart?: OverviewSalesChart | null;
  period: PeriodKey;
  onPeriodChange: (period: PeriodKey) => void;
};

function zeroChartLabels(days: number): string[] {
  const n = Math.max(1, days);
  const end = new Date();
  end.setHours(12, 0, 0, 0);
  const labels: string[] = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(end);
    d.setDate(end.getDate() - i);
    labels.push(d.toISOString().slice(0, 10));
  }
  return labels;
}

export function SalesChart({
  copy,
  locale,
  chart,
  period,
  onPeriodChange,
}: SalesChartProps) {
  const { sales } = copy;
  const filters = useMemo(() => getFilterCopy(locale), [locale]);
  const [open, setOpen] = useState(false);

  const periodOptions = useMemo(
    () => PERIOD_ORDER.map((value) => ({ value, label: filters.periods[value] })),
    [filters.periods],
  );

  const labels = useMemo(() => {
    if (chart?.labels && chart.labels.length > 0) return chart.labels;
    return zeroChartLabels(periodMaxDays(period) ?? 7);
  }, [chart?.labels, period]);

  const values = useMemo(() => {
    if (chart?.values && chart.values.length > 0) {
      return chart.values.map((v) => Number(v) || 0);
    }
    return labels.map(() => 0);
  }, [chart?.values, labels]);

  return (
    <section className="rounded-2xl bg-surface p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink sm:text-base">{sales.title}</h2>
        <FilterMenu
          label={filters.periods[period]}
          sheetTitle={filters.sheetPeriod}
          value={period}
          options={periodOptions}
          open={open}
          onOpenChange={setOpen}
          onChange={(value) => onPeriodChange(value as PeriodKey)}
          className="[&_button]:h-10 [&_button]:bg-inset [&_button]:px-3 [&_button]:text-xs"
        />
      </div>

      <TrendChart
        className="h-[300px] w-full"
        labels={labels}
        values={values}
        ariaLabel={sales.title}
        valueFormat="money"
        locale={locale}
      />
    </section>
  );
}
