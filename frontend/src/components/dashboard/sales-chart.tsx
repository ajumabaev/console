"use client";

import { BarChart3 } from "lucide-react";
import { useMemo, useState } from "react";

import { FilterMenu } from "@/components/dashboard/filter-menu";
import { PanelEmptyState } from "@/components/dashboard/panel-empty-state";
import { TrendChart, buildDemoTrendValues } from "@/components/dashboard/trend-chart";
import { getFilterCopy } from "@/content/dashboard/filters";
import type { DashboardCopy } from "@/content/dashboard/messages";
import { PERIOD_ORDER, type PeriodKey } from "@/lib/table-filters";
import type { OverviewSalesChart } from "@/types/api";
import type { Locale } from "@/types/landing";

type SalesChartProps = {
  copy: DashboardCopy;
  locale: Locale;
  chart?: OverviewSalesChart | null;
};

const PERIOD_LABELS: Record<PeriodKey, number> = {
  "7d": 7,
  "30d": 5,
  "90d": 4,
  all: 4,
};

export function SalesChart({ copy, locale, chart }: SalesChartProps) {
  const { sales } = copy;
  const filters = useMemo(() => getFilterCopy(locale), [locale]);
  const [period, setPeriod] = useState<PeriodKey>("7d");
  const [open, setOpen] = useState(false);

  const periodOptions = useMemo(
    () => PERIOD_ORDER.map((value) => ({ value, label: filters.periods[value] })),
    [filters.periods],
  );

  const apiChartPresent = chart != null;

  const labels = useMemo(() => {
    if (apiChartPresent && chart) {
      if (chart.labels.length === 0) return [];
      const count = PERIOD_LABELS[period];
      return chart.labels.slice(-count);
    }
    const count = PERIOD_LABELS[period];
    if (period === "7d") return sales.chartLabels.slice(-count);
    if (period === "30d") {
      return sales.chartLabels.length >= 5
        ? sales.chartLabels.filter((_, index) => index % 2 === 0).slice(0, 5)
        : sales.chartLabels;
    }
    return sales.chartLabels.slice(0, count);
  }, [chart, apiChartPresent, period, sales.chartLabels]);

  const values = useMemo(() => {
    if (apiChartPresent && chart) {
      if (chart.labels.length === 0) return [];
      const count = PERIOD_LABELS[period];
      return chart.values.slice(-count).map((v) => Number(v) || 0);
    }
    return buildDemoTrendValues(
      labels.length,
      period === "7d" ? 0.9 : period === "30d" ? 1 : period === "90d" ? 1.08 : 1.15,
    );
  }, [chart, apiChartPresent, labels.length, period]);

  const apiChartEmpty = apiChartPresent && labels.length === 0;

  return (
    <section className="rounded-2xl bg-surface p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink sm:text-base">{sales.title}</h2>
        <FilterMenu
          label={filters.periods[period]}
          value={period}
          options={periodOptions}
          open={open}
          onOpenChange={setOpen}
          onChange={(value) => setPeriod(value as PeriodKey)}
          className="[&_button]:h-10 [&_button]:bg-inset [&_button]:px-3 [&_button]:text-xs"
        />
      </div>

      {apiChartEmpty ? (
        <PanelEmptyState
          icon={BarChart3}
          title={copy.empty.chartTitle}
          description={copy.empty.chartDescription}
          className="h-[140px] sm:h-[168px]"
        />
      ) : (
        <TrendChart
          className="h-[140px] w-full sm:h-[168px]"
          labels={labels}
          values={values}
          ariaLabel={sales.title}
        />
      )}
    </section>
  );
}
