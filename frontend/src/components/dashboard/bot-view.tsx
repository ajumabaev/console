"use client";

import {
  BarChart3,
  Calendar,
  Check,
  Copy,
  ExternalLink,
  Megaphone,
  Plus,
  ShoppingBag,
  UserPlus,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";

import { BotBroadcastsPanel } from "@/components/dashboard/bot-broadcasts-panel";
import { BotSettingsPanel } from "@/components/dashboard/bot-settings-panel";
import { DASHBOARD_NAV_ICONS } from "@/components/dashboard/dashboard-nav";
import {
  DashboardFilterTabs,
  DashboardTabsBar,
  DashboardToolbar,
  DashboardToolbarSearch,
} from "@/components/dashboard/dashboard-toolbar";
import { FilterMenu } from "@/components/dashboard/filter-menu";
import { MetricDelta } from "@/components/dashboard/metric-delta";
import {
  formatMobileCardTitle,
  MobileTableCard,
  MobileTableCardList,
  MobileTableDetailRow,
} from "@/components/dashboard/mobile-table-cards";
import { PanelEmptyState } from "@/components/dashboard/panel-empty-state";
import { QueryError } from "@/components/dashboard/query-error";
import { TableEmptyState } from "@/components/dashboard/table-empty-state";
import { TrendChart } from "@/components/dashboard/trend-chart";
import { Button } from "@/components/ui/button";
import { DashboardPageSkeleton } from "@/components/ui/skeleton";
import { showToast } from "@/components/toast/toast-provider";
import type {
  BotCommandStatusKey,
  BotPageCopy,
  BotSeriesKey,
  BotTabKey,
} from "@/content/dashboard/bot";
import { getFilterCopy } from "@/content/dashboard/filters";
import { ApiError } from "@/lib/api-client";
import { apiErrorMessage } from "@/lib/api-error-message";
import {
  BOT_TOGGLE_COOLDOWN_MS,
  BOT_TOGGLE_RATE_LIMIT_COOLDOWN_MS,
  shouldWarnTelegramProfilePartial,
  telegramIssueDetail,
} from "@/lib/bot-telegram";
import { useBotTelegramPoll } from "@/lib/hooks/use-bot-telegram-poll";
import { useSilentCooldown } from "@/lib/hooks/use-silent-cooldown";
import {
  fetchBot,
  fetchBotActivity,
  fetchBotCommands,
  fetchBotEvents,
  revealBotToken,
  startBot,
  stopBot,
} from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import {
  formatEmptyCell,
  formatPercentLabel,
  formatUzs,
  localeTag,
} from "@/lib/format";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { useUserTimezone } from "@/components/dashboard/user-timezone-provider";
import { QUERY_KEYS } from "@/lib/query-cache";
import {
  PERIOD_ORDER,
  periodMaxDays,
  type PeriodKey,
} from "@/lib/table-filters";
import { useDashboardTab } from "@/lib/use-dashboard-tab";
import { useIsPlatformAdmin } from "@/lib/dashboard-identity";
import type { BotEventKind, BotResponse, BotTelegramStatus } from "@/types/api";
import type { Locale } from "@/types/landing";

function localYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function zeroDayLabels(days: number): string[] {
  const n = Math.max(1, days);
  const end = new Date();
  end.setHours(12, 0, 0, 0);
  const labels: string[] = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(end);
    d.setDate(end.getDate() - i);
    labels.push(localYmd(d));
  }
  return labels;
}

type BotUiStatus = "active" | "degraded" | "stopped";

function resolveBotUiStatus(bot: Pick<BotResponse, "is_running" | "telegram">): BotUiStatus {
  if (!bot.is_running) return "stopped";
  // Pre-rollout / empty fallback: no telegram block yet.
  if (bot.telegram == null) return "active";
  if (bot.telegram.sync_status === "pending") return "active";
  if (!bot.telegram.webhook_ok) return "degraded";
  if (!bot.telegram.profile_ok) return "degraded";
  if (bot.telegram.sync_status !== "ok") return "degraded";
  return "active";
}


type BotViewProps = {
  copy: BotPageCopy;
  locale: Locale;
  initialTab?: string | null;
};

const TAB_ORDER = ["overview", "commands", "broadcasts", "settings"] as const satisfies readonly BotTabKey[];
const SERIES_ORDER: BotSeriesKey[] = ["messages", "users", "orders"];

const commandStatusTone: Record<BotCommandStatusKey, string> = {
  active: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  disabled: "bg-inset text-muted",
};

const CommandStatusIcon = {
  active: Check,
  disabled: X,
} as const;

const EventIcon = {
  order: ShoppingBag,
  customer: UserPlus,
  broadcast: Megaphone,
} as const;

const eventIconTone: Record<BotEventKind, string> = {
  order: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  customer:
    "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  broadcast: "bg-inset text-muted",
};

const BOT_EVENTS_LIMIT = 4;

export function BotView({ copy, locale, initialTab }: BotViewProps) {
  const isPlatformAdmin = useIsPlatformAdmin();
  const {
    data: bot,
    loading,
    error,
    reload,
    mutate: mutateBot,
  } = useCachedQuery(QUERY_KEYS.bot, () => fetchBot(), { staleMs: 45_000 });
  const { data: commandsData, reload: reloadCommands } = useCachedQuery(
    QUERY_KEYS.botCommands,
    () => fetchBotCommands(),
    { staleMs: 45_000 },
  );
  const { data: eventsData, reload: reloadEvents } = useCachedQuery(
    QUERY_KEYS.botEvents,
    () => fetchBotEvents(),
    { staleMs: 45_000 },
  );
  const filters = useMemo(() => getFilterCopy(locale), [locale]);
  const [tab, setTab] = useDashboardTab(TAB_ORDER, "overview", initialTab);
  const [series, setSeries] = useState<BotSeriesKey>("messages");
  const [period, setPeriod] = useState<PeriodKey>("7d");
  const reportingTz = useUserTimezone();
  const apiPeriod = period === "all" ? "90d" : period;
  const activityQueryKey = QUERY_KEYS.botActivity(apiPeriod, reportingTz);
  const { data: activityData, queryKey: activityDataKey } = useCachedQuery(
    activityQueryKey,
    () => fetchBotActivity(apiPeriod),
    { staleMs: 45_000 },
  );
  const activityInSync = activityDataKey === activityQueryKey && activityData != null;
  const [periodOpen, setPeriodOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [commandStatus, setCommandStatus] = useState<"all" | BotCommandStatusKey>("all");
  const [commandStatusOpen, setCommandStatusOpen] = useState(false);
  const [botBusy, setBotBusy] = useState(false);
  const toggleCooldown = useSilentCooldown(BOT_TOGGLE_COOLDOWN_MS);

  useBotTelegramPoll(bot, reload);

  const botUiStatus = bot ? resolveBotUiStatus(bot) : "stopped";
  const botRunning = Boolean(bot?.is_running);

  const periodOptions = useMemo(
    () => PERIOD_ORDER.map((value) => ({ value, label: filters.periods[value] })),
    [filters.periods],
  );

  const commandRows = useMemo(
    () =>
      (commandsData?.items ?? []).map((item) => ({
        id: String(item.id),
        name: item.command.startsWith("/") ? item.command : `/${item.command}`,
        description: item.description,
        usage: item.usage_count ?? 0,
        conversion: "—",
        status: (item.is_active ? "active" : "disabled") as BotCommandStatusKey,
      })),
    [commandsData?.items],
  );

  const hasCommandData = (commandsData?.items?.length ?? 0) > 0;

  const commandStatusOptions = useMemo(
    () => [
      { value: "all", label: copy.commandsPage.statusFilterAll },
      { value: "active", label: copy.commandsPage.statuses.active },
      { value: "disabled", label: copy.commandsPage.statuses.disabled },
    ],
    [copy.commandsPage.statusFilterAll, copy.commandsPage.statuses],
  );

  const filteredCommands = useMemo(() => {
    const q = commandQuery.trim().toLowerCase();
    return commandRows.filter((row) => {
      if (commandStatus !== "all" && row.status !== commandStatus) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.description.toLowerCase().includes(q)
      );
    });
  }, [commandQuery, commandStatus, commandRows]);

  const chartLabels = useMemo(() => {
    if (!activityInSync) return null;
    const seriesChart = activityData?.charts?.[series];
    if (seriesChart?.labels && seriesChart.labels.length > 0) {
      return seriesChart.labels;
    }
    return zeroDayLabels(periodMaxDays(period) ?? 7);
  }, [activityData?.charts, activityInSync, period, series]);

  const chartValues = useMemo(() => {
    if (!activityInSync || chartLabels == null) return null;
    const seriesChart = activityData?.charts?.[series];
    if (seriesChart?.values && seriesChart.values.length > 0) {
      return seriesChart.values.map((v) => Number(v) || 0);
    }
    return chartLabels.map(() => 0);
  }, [activityData, activityData?.charts, activityInSync, chartLabels, series]);

  const activityChartReady = activityInSync && chartValues != null && chartLabels != null;

  const popularCommands = useMemo(() => {
    const items = (commandsData?.items ?? [])
      .map((item) => ({
        name: item.command.startsWith("/") ? item.command : `/${item.command}`,
        usage: item.usage_count ?? 0,
      }))
      .filter((item) => item.usage > 0)
      .sort((a, b) => b.usage - a.usage)
      .slice(0, 6);
    const total = items.reduce((sum, item) => sum + item.usage, 0);
    if (total <= 0) return [];
    return items.map((item) => ({
      name: item.name,
      percent: Math.round((item.usage / total) * 1000) / 10,
    }));
  }, [commandsData?.items]);

  const recentEvents = useMemo(
    () => (eventsData?.items ?? []).slice(0, BOT_EVENTS_LIMIT),
    [eventsData?.items],
  );

  const eventFeedItems = useMemo(
    () =>
      recentEvents.map((event) => {
        const raw = event.ref.replace(/^@+/, "").trim();
        const detail =
          event.kind === "customer" && raw ? `@${raw}` : raw;
        return {
          id: event.id,
          kind: event.kind,
          detail,
          created_at: event.at ?? "",
        };
      }),
    [recentEvents],
  );

  const copyToken = async () => {
    try {
      const revealed = await revealBotToken();
      await navigator.clipboard.writeText(revealed.token);
      showToast(copy.copied, "success");
    } catch {
      showToast(copy.copyToken, "error");
    }
  };

  const toggleBotRunning = async () => {
    if (botBusy || !toggleCooldown.isOpen()) return;
    const wasRunning = botRunning;
    setBotBusy(true);
    try {
      const next = wasRunning ? await stopBot() : await startBot();
      mutateBot(next);
      toggleCooldown.arm();
      if (wasRunning) {
        showToast(copy.stoppedToast, "success");
        // stop returns 200 even if deleteWebhook failed — surface telegram error.
        if (next.telegram?.last_error_code) {
          showToast(copy.stopFailed, "warning");
        }
        return;
      }
      showToast(copy.startedToast, "success");
      if (shouldWarnTelegramProfilePartial(next.telegram)) {
        showToast(copy.profilePartial, "warning");
      }
      void reload();
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 429) {
        toggleCooldown.arm(BOT_TOGGLE_RATE_LIMIT_COOLDOWN_MS);
        void reload();
        return;
      }
      showToast(
        apiErrorMessage(error, wasRunning ? copy.stopFailed : copy.startFailed),
        "error",
      );
      toggleCooldown.arm();
      // BE may have persisted is_running/health before raising (e.g. start fail).
      void reload();
    } finally {
      setBotBusy(false);
    }
  };

  if (!bot) {
    if (error) {
      return <QueryError error={error} onRetry={() => void reload()} />;
    }
    return <DashboardPageSkeleton label="Loading bot" />;
  }

  const tokenMasked = bot?.has_token ? bot.token_masked || "" : "";
  const botUsername = bot?.username?.replace(/^@/, "").trim() || "";
  const openBotHref = botUsername ? `https://t.me/${botUsername}` : null;

  const copyUsername = async () => {
    if (!botUsername) return;
    try {
      await navigator.clipboard.writeText(botUsername);
      showToast(copy.copied, "success");
    } catch {
      showToast(copy.copyUsername, "error");
    }
  };

  const messages7d = bot?.stats.messages_7d ?? 0;
  const users7d = bot?.stats.users_7d ?? 0;
  const orders7d = bot?.stats.orders_7d ?? 0;
  const conversionProxy =
    users7d > 0
      ? formatPercentLabel((orders7d / users7d) * 100)
      : "0%";

  const overviewKpis = copy.kpis.map((kpi) => {
    if (kpi.key === "messages") {
      return { ...kpi, value: String(messages7d), delta: "0%" };
    }
    if (kpi.key === "users") {
      return { ...kpi, value: String(users7d), delta: "0%" };
    }
    if (kpi.key === "orders") {
      return { ...kpi, value: String(orders7d), delta: "0%" };
    }
    if (kpi.key === "conversion") {
      return { ...kpi, value: conversionProxy, delta: "0%" };
    }
    return { ...kpi, value: "0", delta: "0%" };
  });

  return (
    <div className="flex flex-col gap-4">
      <DashboardTabsBar
        tabs={TAB_ORDER.map((key) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(key)}
              className={cn(
                "inline-flex shrink-0 min-h-10 items-center rounded-full px-3.5 text-sm font-medium transition-colors",
                active
                  ? "bg-accent text-on-accent"
                  : "bg-surface text-muted hover:text-ink",
              )}
            >
              {copy.tabs[key]}
            </button>
          );
        })}
        actions={
          tab === "overview" ? (
            <FilterMenu
              label={filters.periods[period]}
              sheetTitle={filters.sheetPeriod}
              value={period}
              options={periodOptions}
              open={periodOpen}
              onOpenChange={setPeriodOpen}
              onChange={(value) => setPeriod(value as PeriodKey)}
              icon={
                <Calendar className="h-4 w-4" strokeWidth={1.75} aria-hidden />
              }
            />
          ) : null
        }
      />

      {tab === "commands" ? (
        <>
          <DashboardToolbar
            search={
              <DashboardToolbarSearch
                value={commandQuery}
                onChange={setCommandQuery}
                placeholder={copy.commandsPage.searchPlaceholder}
              />
            }
            filters={
              <FilterMenu
                label={
                  commandStatus === "all"
                    ? copy.commandsPage.statusFilterAll
                    : `${filters.statusPrefix}${copy.commandsPage.statuses[commandStatus]}`
                }
                sheetTitle={filters.sheetStatus}
                value={commandStatus}
                options={commandStatusOptions}
                open={commandStatusOpen}
                onOpenChange={setCommandStatusOpen}
                onChange={(value) =>
                  setCommandStatus(value as "all" | BotCommandStatusKey)
                }
              />
            }
            primaryAction={
              isPlatformAdmin ? undefined : (
                <Button
                  type="button"
                  variant="accent"
                  disabled
                  className="h-10 shrink-0 rounded-full px-3.5 text-sm opacity-60"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden />
                  {copy.commandsPage.add}
                </Button>
              )
            }
          />

          {filteredCommands.length === 0 ? (
            <TableEmptyState
              icon={DASHBOARD_NAV_ICONS.bot}
              title={
                hasCommandData
                  ? copy.commandsPage.emptyFilter.title
                  : copy.commandsPage.empty.title
              }
              description={
                hasCommandData
                  ? copy.commandsPage.emptyFilter.description
                  : copy.commandsPage.empty.description
              }
            />
          ) : (
            <>
              <MobileTableCardList>
                {filteredCommands.map((row) => {
                  const StatusIcon = CommandStatusIcon[row.status];
                  return (
                    <MobileTableCard
                      key={row.id}
                      title={formatMobileCardTitle(
                        copy.commandsPage.cardTitle,
                        row.id,
                      )}
                    >
                      <MobileTableDetailRow
                        label={copy.commandsPage.columns.command}
                        value={
                          <span className="font-semibold tabular-nums">
                            {row.name}
                          </span>
                        }
                      />
                      <MobileTableDetailRow
                        label={copy.commandsPage.columns.description}
                        value={row.description}
                      />
                      <MobileTableDetailRow
                        label={copy.commandsPage.columns.usage}
                        value={
                          <span className="font-medium tabular-nums">
                            {formatUzs(String(row.usage))}
                          </span>
                        }
                      />
                      <MobileTableDetailRow
                        label={copy.commandsPage.columns.conversion}
                        value={
                          <span className="tabular-nums">{row.conversion}</span>
                        }
                      />
                      <MobileTableDetailRow
                        label={copy.commandsPage.columns.status}
                        value={
                          <span
                            className={cn(
                              "inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold",
                              commandStatusTone[row.status],
                            )}
                          >
                            <StatusIcon
                              className="h-3.5 w-3.5"
                              strokeWidth={2.25}
                              aria-hidden
                            />
                            {copy.commandsPage.statuses[row.status]}
                          </span>
                        }
                      />
                    </MobileTableCard>
                  );
                })}
              </MobileTableCardList>
              <section className="hidden overflow-hidden rounded-2xl bg-surface lg:block">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs font-medium text-muted">
                        <th className="h-14 pl-4 pr-3 align-middle font-medium">
                          {copy.commandsPage.columns.command}
                        </th>
                        <th className="h-14 pr-3 align-middle font-medium">
                          {copy.commandsPage.columns.description}
                        </th>
                        <th className="h-14 pr-3 align-middle font-medium">
                          {copy.commandsPage.columns.usage}
                        </th>
                        <th className="h-14 pr-3 align-middle font-medium">
                          {copy.commandsPage.columns.conversion}
                        </th>
                        <th className="h-14 pr-4 align-middle font-medium">
                          {copy.commandsPage.columns.status}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredCommands.map((row) => {
                        const StatusIcon = CommandStatusIcon[row.status];
                        return (
                          <tr key={row.id} className="align-middle">
                            <td className="py-5 pl-4 pr-3 text-sm font-semibold tabular-nums text-ink">
                              {row.name}
                            </td>
                            <td className="py-5 pr-3 text-sm text-muted">
                              {formatEmptyCell(row.description)}
                            </td>
                            <td className="py-5 pr-3 text-sm font-medium tabular-nums text-ink">
                              {formatUzs(String(row.usage))}
                            </td>
                            <td className="py-5 pr-3 text-sm tabular-nums text-ink">
                              {row.conversion}
                            </td>
                            <td className="py-5 pr-4">
                              <span
                                className={cn(
                                  "inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold",
                                  commandStatusTone[row.status],
                                )}
                              >
                                <StatusIcon
                                  className="h-3.5 w-3.5"
                                  strokeWidth={2.25}
                                  aria-hidden
                                />
                                {copy.commandsPage.statuses[row.status]}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </>
      ) : null}

      {tab === "broadcasts" ? <BotBroadcastsPanel locale={locale} /> : null}

      {tab === "settings" ? (
        <BotSettingsPanel locale={locale} bot={bot ?? null} onSaved={() => void reload()} />
      ) : null}

      {tab === "overview" ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {overviewKpis.map((kpi) => (
              <div key={kpi.key} className="rounded-2xl bg-surface p-4">
                <p className="text-xs font-medium text-muted">{kpi.label}</p>
                <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-ink sm:text-2xl">
                  {kpi.value}
                </p>
                <MetricDelta value={kpi.delta} />
              </div>
            ))}
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_17.5rem]">
            <section className="rounded-2xl bg-surface p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-ink sm:text-base">
                  {copy.activityTitle}
                </h2>
                <DashboardFilterTabs
                  aria-label={copy.activityTitle}
                  className="gap-1.5"
                  bleed={false}
                >
                  {SERIES_ORDER.map((key) => {
                    const active = series === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSeries(key)}
                        className={cn(
                          "inline-flex h-8 shrink-0 items-center rounded-full px-3 text-xs font-medium transition-colors",
                          active
                            ? "bg-accent text-on-accent"
                            : "bg-inset text-muted hover:text-ink",
                        )}
                      >
                        {copy.series[key]}
                      </button>
                    );
                  })}
                </DashboardFilterTabs>
              </div>

              {activityChartReady ? (
                <TrendChart
                  className="h-[300px] w-full"
                  labels={chartLabels}
                  values={chartValues ?? []}
                  ariaLabel={copy.activityTitle}
                  valueFormat="count"
                  locale={locale}
                />
              ) : (
                <div
                  className="storebox-skeleton-block h-[300px] w-full rounded-xl"
                  aria-busy
                  aria-label={copy.activityTitle}
                />
              )}
            </section>

            <div className="hidden xl:block">
              <OverviewBotCard
                copy={copy}
                status={botUiStatus}
                telegram={bot?.telegram}
                username={botUsername}
                tokenMasked={tokenMasked}
                running={botRunning}
                busy={botBusy}
                openHref={openBotHref}
                onCopyUsername={() => void copyUsername()}
                onCopyToken={() => void copyToken()}
                onToggleRunning={() => void toggleBotRunning()}
              />
            </div>
          </div>

          <div className="grid items-stretch gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(15rem,17.5rem)] xl:grid-cols-2">
            <section className="flex h-full min-w-0 flex-col rounded-2xl bg-surface p-4 sm:p-5">
              <h2 className="mb-4 shrink-0 text-sm font-semibold text-ink sm:text-base">
                {copy.commandsTitle}
              </h2>
              {popularCommands.length === 0 ? (
                <PanelEmptyState
                  icon={DASHBOARD_NAV_ICONS.bot}
                  title={copy.empty.commands.title}
                  description={copy.empty.commands.description}
                  className="min-h-0 flex-1 py-0"
                />
              ) : (
                <ul className="space-y-5">
                  {popularCommands.map((item) => (
                    <li key={item.name}>
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium tabular-nums text-ink">
                          {item.name}
                        </span>
                        <span className="text-muted tabular-nums">
                          {item.percent}%
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-inset">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${Math.min(item.percent, 100)}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="flex h-full min-w-0 flex-col rounded-2xl bg-surface py-4 sm:py-5">
              <h2 className="mb-4 shrink-0 px-4 text-sm font-semibold text-ink sm:px-5 sm:text-base">
                {copy.eventsTitle}
              </h2>
              {recentEvents.length === 0 ? (
                <PanelEmptyState
                  icon={BarChart3}
                  title={copy.empty.events.title}
                  description={copy.empty.events.description}
                  className="mx-4 flex-1 sm:mx-5"
                />
              ) : (
                <BotEventsFeed
                  copy={copy}
                  items={eventFeedItems}
                  locale={locale}
                />
              )}
            </section>

            <div className="h-full min-h-0 xl:hidden">
              <OverviewBotCard
                copy={copy}
                status={botUiStatus}
                telegram={bot?.telegram}
                username={botUsername}
                tokenMasked={tokenMasked}
                running={botRunning}
                busy={botBusy}
                openHref={openBotHref}
                onCopyUsername={() => void copyUsername()}
                onCopyToken={() => void copyToken()}
                onToggleRunning={() => void toggleBotRunning()}
              />
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

function OverviewBotCard({
  copy,
  status,
  telegram,
  username,
  tokenMasked,
  running,
  busy,
  openHref,
  onCopyUsername,
  onCopyToken,
  onToggleRunning,
}: {
  copy: BotPageCopy;
  status: BotUiStatus;
  telegram?: BotTelegramStatus | null;
  username: string;
  tokenMasked: string;
  running: boolean;
  busy: boolean;
  openHref: string | null;
  onCopyUsername: () => void;
  onCopyToken: () => void;
  onToggleRunning: () => void;
}) {
  const issueDetail =
    status === "degraded" ? telegramIssueDetail(telegram) : null;
  return (
    <section
      className={cn(
        "flex h-full flex-col justify-between gap-5 rounded-2xl p-4 sm:p-5",
        status === "active"
          ? "bg-[color-mix(in_srgb,var(--accent)_12%,var(--surface))]"
          : "bg-surface",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink">{copy.botName}</h2>
        <span
          className={cn(
            "inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-semibold",
            status === "active" &&
              "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
            status === "degraded" && "bg-inset text-muted",
            status === "stopped" && "bg-inset text-muted",
          )}
        >
          {status === "active"
            ? copy.active
            : status === "degraded"
              ? copy.degraded
              : copy.stopped}
        </span>
      </div>

      {issueDetail ? (
        <p
          className="text-xs leading-snug text-muted"
          title={issueDetail}
        >
          <span className="font-medium text-ink">{copy.telegramIssueLabel}: </span>
          {issueDetail}
        </p>
      ) : null}

      <div className="space-y-3">
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted">
            {copy.usernameLabel}
          </p>
          <div className="flex items-center gap-2 rounded-full bg-inset px-3 py-2">
            <input
              type="text"
              readOnly
              tabIndex={-1}
              value={username || ""}
              className="min-w-0 flex-1 cursor-default bg-transparent text-sm text-ink outline-none"
              onFocus={(e) => e.currentTarget.blur()}
              aria-label={copy.usernameLabel}
            />
            <button
              type="button"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:text-ink disabled:opacity-40"
              aria-label={copy.copyUsername}
              disabled={!username}
              onClick={onCopyUsername}
            >
              <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted">
            {copy.tokenLabel}
          </p>
          <div className="flex items-center gap-2 rounded-full bg-inset px-3 py-2">
            <p className="min-w-0 flex-1 text-sm tabular-nums tracking-wider text-ink">
              {tokenMasked}
            </p>
            <button
              type="button"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:text-ink"
              aria-label={copy.copyToken}
              onClick={onCopyToken}
            >
              <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Button
          type="button"
          variant={running ? "danger" : "success"}
          loading={busy}
          disabled={busy}
          className="h-10 w-full rounded-full text-sm"
          onClick={onToggleRunning}
        >
          {running ? copy.stopBot : copy.startBot}
        </Button>
        {openHref ? (
          <Button
            href={openHref}
            target="_blank"
            rel="noreferrer"
            variant="outline"
            className="h-10 w-full rounded-full text-sm"
          >
            <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
            {copy.openBot}
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled
            className="h-10 w-full rounded-full text-sm opacity-60"
          >
            <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
            {copy.openBot}
          </Button>
        )}
      </div>
    </section>
  );
}

type BotEventFeedItem = {
  id: string;
  kind: BotEventKind;
  detail: string;
  created_at: string;
};

function formatEventTime(iso: string, locale: Locale): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString(localeTag(locale), {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function BotEventsFeed({
  copy,
  items,
  locale,
}: {
  copy: BotPageCopy;
  items: BotEventFeedItem[];
  locale: Locale;
}) {
  return (
    <ul className="divide-y divide-border">
      {items.map((item) => {
        const Icon = EventIcon[item.kind] ?? ShoppingBag;
        const title = copy.eventKinds[item.kind];
        const help = item.detail.trim();
        const timestamp = formatEventTime(item.created_at, locale);
        return (
          <li
            key={item.id}
            className="flex items-start gap-3 px-4 py-3.5 first:pt-3 last:pb-3 sm:px-5"
          >
            <span
              className={cn(
                "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
                eventIconTone[item.kind],
              )}
            >
              <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-ink">{title}</p>
              {help ? (
                <p className="mt-0.5 text-xs text-muted">{help}</p>
              ) : null}
            </div>
            {timestamp ? (
              <time
                className="shrink-0 pt-0.5 text-xs tabular-nums text-muted"
                dateTime={item.created_at}
              >
                {timestamp}
              </time>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
