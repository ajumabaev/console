"use client";

import { ExternalLink, Megaphone, PackagePlus, Settings2 } from "lucide-react";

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
  conversionClientsTotal?: number | null;
  /** Platform admin: hide merchant bot card + quick actions. */
  hideMerchantChrome?: boolean;
};

const ZERO_FUNNEL: OverviewConversionFunnelBar[] = [
  { key: "visitors", count: 0, percent: 0 },
  { key: "viewed", count: 0, percent: 0 },
  { key: "cart", count: 0, percent: 0 },
  { key: "ordered", count: 0, percent: 0 },
  { key: "completed", count: 0, percent: 0 },
];

export function OverviewAside({
  copy,
  locale: _locale,
  bot,
  conversionPct,
  conversionDeltaPct,
  conversionFunnel,
  conversionClientsTotal,
  hideMerchantChrome = false,
}: OverviewAsideProps) {
  void _locale;
  const { telegramBot, quickActions, conversion } = copy;
  const configureBotHref = "/dashboard/bot?tab=settings";
  const productsHref = "/dashboard/products/new";
  const broadcastsHref = "/dashboard/bot?tab=broadcasts";
  const botRunning = bot?.is_running ?? false;
  const botUsername = bot?.username?.replace(/^@/, "").trim() || "";
  const openBotHref = botUsername ? `https://t.me/${botUsername}` : null;
  const funnel =
    conversionFunnel && conversionFunnel.length > 0
      ? conversionFunnel
      : ZERO_FUNNEL;

  const conversionValue = formatPercentLabel(conversionPct ?? "0");

  const funnelLabel = (key: OverviewConversionFunnelBar["key"]) => {
    if (key === "visitors") return conversion.funnel.visitors;
    if (key === "viewed") return conversion.funnel.viewed;
    if (key === "cart") return conversion.funnel.cart;
    if (key === "ordered") return conversion.funnel.ordered;
    if (key === "completed") return conversion.funnel.completed;
    return key;
  };

  const actions = [
    {
      label: quickActions.addProduct,
      icon: PackagePlus,
      href: productsHref,
      disabled: false,
    },
    {
      label: quickActions.createBroadcast,
      icon: Megaphone,
      href: broadcastsHref,
      disabled: true,
    },
    {
      label: quickActions.configureBot,
      icon: Settings2,
      href: configureBotHref,
      disabled: false,
    },
  ] as const;

  const botCard = (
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
          <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
          {telegramBot.openBot}
        </Button>
      ) : (
        <Button
          type="button"
          variant="outline"
          disabled
          className="mt-4 h-10 w-full rounded-full text-sm opacity-60"
        >
          <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
          {telegramBot.openBot}
        </Button>
      )}
    </section>
  );

  const actionsCard = (
    <section className="rounded-2xl bg-surface p-4 sm:p-5">
      <h2 className="mb-3 text-sm font-semibold text-ink">{quickActions.title}</h2>
      <ul className="space-y-2">
        {actions.map((action) => {
          const Icon = action.icon;
          const className = cn(
            "flex min-h-10 w-full items-center gap-2.5 rounded-full bg-inset px-3 text-left text-sm font-medium text-ink transition-colors",
            action.disabled
              ? "cursor-not-allowed opacity-60"
              : "hover:opacity-90",
          );

          if (action.disabled) {
            return (
              <li key={action.label}>
                <button
                  type="button"
                  disabled
                  className={className}
                  aria-disabled
                >
                  <Icon
                    className="h-4 w-4 shrink-0 text-ink"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                  {action.label}
                </button>
              </li>
            );
          }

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
  );

  return (
    <aside
      className={cn(
        // Mobile/sm: bot+actions | conversion (equal height). Desktop: column.
        "grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 xl:flex xl:flex-col xl:sticky xl:top-4 xl:self-start",
      )}
    >
      {hideMerchantChrome ? null : (
        <div className="flex min-h-0 min-w-0 flex-col gap-3">
          {botCard}
          {actionsCard}
        </div>
      )}
      <div className="flex min-h-0 min-w-0 flex-col sm:h-full">
        <section className="flex h-full min-h-0 flex-1 flex-col rounded-2xl bg-surface p-4 sm:p-5">
          <div className="mb-4 flex items-end justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                {conversion.title}
              </h2>
              <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-ink">
                {conversionValue}
              </p>
            </div>
            <MetricDelta
              value={conversionDeltaPct ?? "0%"}
              className="mt-0"
            />
          </div>
          <ul className="mt-auto space-y-5">
            {funnel.map((bar) => {
              const label =
                "label" in bar && typeof bar.label === "string"
                  ? bar.label
                  : funnelLabel(bar.key);
              return (
                <li key={bar.key}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <span className="text-muted">{label}</span>
                    <div className="flex items-center gap-2">
                      {bar.key === "visitors" ? (
                        <span className="tabular-nums text-muted">
                          {bar.count ?? 0} · {conversionClientsTotal ?? 0}{" "}
                          {conversion.funnel.clientsTotalSuffix}
                        </span>
                      ) : null}
                      <span className="font-medium tabular-nums text-ink">
                        {bar.percent}%
                      </span>
                    </div>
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
      </div>
    </aside>
  );
}
