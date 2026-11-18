"use client";

import { Megaphone, PackagePlus, Settings2 } from "lucide-react";

import { MetricDelta } from "@/components/dashboard/metric-delta";
import { Button } from "@/components/ui/button";
import { LocalizedLink } from "@/components/ui/localized-link";
import type { DashboardCopy } from "@/content/dashboard/messages";
import { cn } from "@/lib/cn";
import { formatPercentLabel } from "@/lib/format";
import { warmDashboardRoute } from "@/lib/warm-dashboard-data";
import type {
  OverviewBotSummary,
  OverviewConversionFunnelBar,
} from "@/types/api";
import type { Locale } from "@/types/landing";

type OverviewAsideProps = {
  copy: DashboardCopy;
  locale: Locale;
  bot?: OverviewBotSummary | null;
  conversionPct?: string | null;
  conversionDeltaPct?: string | null;
  conversionFunnel?: OverviewConversionFunnelBar[] | null;
};

const ZERO_FUNNEL: OverviewConversionFunnelBar[] = [
  { key: "orders", percent: 0 },
  { key: "active", percent: 0 },
  { key: "paid", percent: 0 },
];

export function OverviewAside({
  copy,
  locale: _locale,
  bot,
  conversionPct,
  conversionDeltaPct,
  conversionFunnel,
}: OverviewAsideProps) {
  void _locale;
  const { telegramBot, quickActions, conversion } = copy;
  const configureBotHref = "/dashboard/bot?tab=settings";
  const productsHref = "/dashboard/products/new";
  const broadcastsHref = "/dashboard/bot?tab=broadcasts";
  const botRunning = bot?.is_running ?? false;
  const botUsername = bot?.username?.replace(/^@/, "").trim() || "";
  const openBotHref = botUsername ? `https://t.me/${botUsername}` : null;
  const fromApi = conversionFunnel != null;
  const funnel =
    fromApi
      ? conversionFunnel.length > 0
        ? conversionFunnel
        : ZERO_FUNNEL
      : conversion.bars.map((bar) => ({
          key: bar.label,
          percent: bar.percent,
          label: bar.label,
        }));

  const conversionValue =
    fromApi
      ? formatPercentLabel(conversionPct ?? "0")
      : conversionPct != null && conversionPct !== ""
        ? formatPercentLabel(conversionPct)
        : conversion.value;

  const funnelLabel = (key: string) => {
    if (key === "orders") return conversion.funnel.orders;
    if (key === "active") return conversion.funnel.active;
    if (key === "paid") return conversion.funnel.paid;
    return key;
  };

  const actions = [
    {
      label: quickActions.addProduct,
      icon: PackagePlus,
      href: productsHref,
    },
    {
      label: quickActions.createBroadcast,
      icon: Megaphone,
      href: broadcastsHref,
    },
    {
      label: quickActions.configureBot,
      icon: Settings2,
      href: configureBotHref,
    },
  ] as const;

  return (
    <aside className="flex flex-col gap-3 xl:sticky xl:top-4 xl:self-start">
      <section
        className={cn(
          "rounded-2xl p-4 sm:p-5",
          botRunning
            ? "bg-[color-mix(in_srgb,var(--accent)_12%,var(--surface))]"
            : "bg-surface",
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-ink">{telegramBot.title}</h2>
          <span
            className={cn(
              "inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-semibold",
              botRunning
                ? "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success"
                : "bg-inset text-muted",
            )}
          >
            {botRunning ? telegramBot.active : telegramBot.stopped}
          </span>
        </div>
        {openBotHref ? (
          <Button
            variant="outline"
            className="mt-4 h-10 w-full rounded-full text-sm"
            href={openBotHref}
            target="_blank"
            rel="noreferrer"
          >
            {telegramBot.openBot}
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled
            className="mt-4 h-10 w-full rounded-full text-sm opacity-60"
          >
            {telegramBot.openBot}
          </Button>
        )}
      </section>

      <section className="rounded-2xl bg-surface p-4 sm:p-5">
        <h2 className="mb-3 text-sm font-semibold text-ink">{quickActions.title}</h2>
        <ul className="space-y-2">
          {actions.map((action) => {
            const Icon = action.icon;
            const className =
              "flex min-h-10 w-full items-center gap-2.5 rounded-full bg-inset px-3 text-left text-sm font-medium text-ink transition-colors hover:opacity-90";
            const warm = () => warmDashboardRoute(action.href);

            return (
              <li key={action.label}>
                <LocalizedLink
                  href={action.href}
                  prefetch
                  className={className}
                  onPointerEnter={warm}
                  onFocus={warm}
                >
                  <Icon
                    className="h-4 w-4 shrink-0 text-ink"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                  {action.label}
                </LocalizedLink>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="rounded-2xl bg-surface p-4 sm:p-5">
        <div className="mb-4 flex items-end justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-ink">{conversion.title}</h2>
            <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-ink">
              {conversionValue}
            </p>
          </div>
          <MetricDelta
            value={fromApi ? (conversionDeltaPct ?? "0%") : (conversionDeltaPct ?? conversion.delta)}
            className="mt-0"
          />
        </div>
        <ul className="space-y-5">
          {funnel.map((bar) => {
            const label =
              "label" in bar && typeof bar.label === "string"
                ? bar.label
                : funnelLabel(bar.key);
            return (
              <li key={bar.key}>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                  <span className="text-muted">{label}</span>
                  <span className="font-medium tabular-nums text-ink">
                    {bar.percent}%
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-inset">
                  <div
                    className={cn(
                      "h-full rounded-full bg-accent transition-all duration-200",
                      bar.percent < 15 && "bg-accent/80",
                    )}
                    style={{ width: `${Math.min(bar.percent, 100)}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </aside>
  );
}
