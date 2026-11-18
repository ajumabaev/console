"use client";

import {
  BarChart3,
  Calendar,
  Check,
  Copy,
  MoreHorizontal,
  Plus,
  Search,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { BotBroadcastsPanel } from "@/components/dashboard/bot-broadcasts-panel";
import { BotSettingsPanel } from "@/components/dashboard/bot-settings-panel";
import { DASHBOARD_NAV_ICONS } from "@/components/dashboard/dashboard-nav";
import { FilterMenu } from "@/components/dashboard/filter-menu";
import { MetricDelta } from "@/components/dashboard/metric-delta";
import { PanelEmptyState } from "@/components/dashboard/panel-empty-state";
import { QueryError } from "@/components/dashboard/query-error";
import { TableEmptyState } from "@/components/dashboard/table-empty-state";
import { TrendChart } from "@/components/dashboard/trend-chart";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  fetchBot,
  fetchBotCommands,
  fetchBotEvents,
  revealBotToken,
  startBot,
  stopBot,
} from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import {
  formatLocaleDateTime,
  formatPercentLabel,
  formatUzs,
} from "@/lib/format";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { QUERY_KEYS } from "@/lib/query-cache";
import { PERIOD_ORDER, type PeriodKey } from "@/lib/table-filters";
import { useDashboardTab } from "@/lib/use-dashboard-tab";
import type { BotEventKind, BotResponse } from "@/types/api";
import type { Locale } from "@/types/landing";

type BotUiStatus = "active" | "degraded" | "stopped";

const TELEGRAM_POLL_MS = 2_500;
const TELEGRAM_POLL_MAX_MS = 30_000;

function resolveBotUiStatus(bot: Pick<BotResponse, "is_running" | "telegram">): BotUiStatus {
  if (!bot.is_running) return "stopped";
  // Pre-rollout / empty fallback: no telegram block yet.
  if (bot.telegram == null) return "active";
  if (!bot.telegram.webhook_ok) return "degraded";
  if (!bot.telegram.profile_ok) return "degraded";
  if (bot.telegram.sync_status !== "ok") return "degraded";
  return "active";
}

function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.detail.trim()) return error.detail;
    if (error.code.trim()) return error.code;
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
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

export function BotView({ copy, locale, initialTab }: BotViewProps) {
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
  const [periodOpen, setPeriodOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [commandStatus, setCommandStatus] = useState<"all" | BotCommandStatusKey>("all");
  const [commandStatusOpen, setCommandStatusOpen] = useState(false);
  const [selectedCommands, setSelectedCommands] = useState<Set<string>>(() => new Set());
  const [botBusy, setBotBusy] = useState(false);

  const botUiStatus = bot ? resolveBotUiStatus(bot) : "stopped";
  const botRunning = botUiStatus !== "stopped";

  useEffect(() => {
    if (bot?.telegram?.sync_status !== "pending") return;

    let cancelled = false;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      if (cancelled) return;
      if (Date.now() - startedAt >= TELEGRAM_POLL_MAX_MS) {
        window.clearInterval(timer);
        return;
      }
      void reload();
    }, TELEGRAM_POLL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [bot?.telegram?.sync_status, reload]);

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
        conversion: "",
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

  const chartValues = useMemo(() => {
    const messages = bot?.stats.messages_7d ?? 0;
    const users = bot?.stats.users_7d ?? 0;
    const orders = bot?.stats.orders_7d ?? 0;
    const point =
      series === "messages" ? messages : series === "users" ? users : orders;
    return Array.from({ length: copy.chartLabels.length }, () => point);
  }, [bot?.stats, copy.chartLabels.length, series]);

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

  const formatEventTitle = (kind: BotEventKind, ref: string) => {
    const template =
      kind === "order"
        ? copy.eventOrder
        : kind === "customer"
          ? copy.eventCustomer
          : copy.eventBroadcast;
    return template.replace("{ref}", ref);
  };

  const allCommandsSelected =
    filteredCommands.length > 0 &&
    filteredCommands.every((row) => selectedCommands.has(row.id));

  const toggleAllCommands = () => {
    setSelectedCommands((prev) => {
      const next = new Set(prev);
      if (allCommandsSelected) {
        for (const row of filteredCommands) next.delete(row.id);
      } else {
        for (const row of filteredCommands) next.add(row.id);
      }
      return next;
    });
  };

  const toggleCommand = (id: string) => {
    setSelectedCommands((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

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
    if (botBusy) return;
    const wasRunning = botRunning;
    setBotBusy(true);
    try {
      const next = wasRunning ? await stopBot() : await startBot();
      mutateBot(next);
      if (wasRunning) {
        showToast(copy.stoppedToast, "success");
        // stop returns 200 even if deleteWebhook failed — surface telegram error.
        if (next.telegram?.last_error_code) {
          const detail =
            next.telegram.last_error_detail?.trim() || copy.stopFailed;
          showToast(detail, "warning");
        }
        return;
      }
      showToast(copy.startedToast, "success");
      if (next.telegram?.profile_ok === false) {
        const detail =
          next.telegram.last_error_detail?.trim() || copy.profilePartial;
        showToast(detail, "warning");
      }
    } catch (error: unknown) {
      showToast(
        apiErrorMessage(error, wasRunning ? copy.stopFailed : copy.startFailed),
        "error",
      );
      // BE may have persisted is_running/health before raising (e.g. start fail).
      void reload();
    } finally {
      setBotBusy(false);
    }
  };

  if (loading && !bot) {
    return <DashboardPageSkeleton label="Loading bot" />;
  }
  if (error && !bot) {
    return (
      <QueryError
        error={error}
        onRetry={() => {
          void reload();
          void reloadCommands();
          void reloadEvents();
        }}
      />
    );
  }

  const tokenMasked = bot?.token_masked || copy.tokenMasked;
  const botUsername = bot?.username?.replace(/^@/, "").trim() || "";
  const openBotHref = botUsername ? `https://t.me/${botUsername}` : null;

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
    return { ...kpi, delta: "0%" };
  });

  const activityValue =
    series === "messages"
      ? String(messages7d)
      : series === "users"
        ? String(users7d)
        : String(orders7d);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {TAB_ORDER.map((key) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={cn(
                  "inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-medium transition-colors",
                  active ? "bg-accent text-on-accent" : "bg-surface text-muted hover:text-ink",
                )}
              >
                {copy.tabs[key]}
              </button>
            );
          })}
        </div>
        {tab === "overview" ? (
          <FilterMenu
            label={filters.periods[period]}
            value={period}
            options={periodOptions}
            open={periodOpen}
            onOpenChange={setPeriodOpen}
            onChange={(value) => setPeriod(value as PeriodKey)}
            icon={<Calendar className="h-4 w-4" strokeWidth={1.75} aria-hidden />}
          />
        ) : null}
      </div>

      {tab === "commands" ? (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                strokeWidth={1.75}
                aria-hidden
              />
              <input
                type="search"
                value={commandQuery}
                onChange={(event) => setCommandQuery(event.target.value)}
                placeholder={copy.commandsPage.searchPlaceholder}
                className="h-10 w-full rounded-full bg-surface py-2 pl-10 pr-4 text-sm text-ink outline-none ring-0 placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent/40"
              />
            </label>
            <FilterMenu
              label={
                commandStatus === "all"
                  ? copy.commandsPage.statusFilterAll
                  : `${filters.statusPrefix}${copy.commandsPage.statuses[commandStatus]}`
              }
              value={commandStatus}
              options={commandStatusOptions}
              open={commandStatusOpen}
              onOpenChange={setCommandStatusOpen}
              onChange={(value) => setCommandStatus(value as "all" | BotCommandStatusKey)}
            />
            <Button
              type="button"
              variant="accent"
              disabled
              className="h-10 shrink-0 rounded-full px-3.5 text-sm opacity-60"
            >
              <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden />
              {copy.commandsPage.add}
            </Button>
          </div>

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
            <section className="overflow-hidden rounded-2xl bg-surface">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs font-medium text-muted">
                      <th className="h-14 w-12 px-4 align-middle">
                        <div className="flex items-center">
                          <Checkbox
                            checked={allCommandsSelected}
                            onChange={toggleAllCommands}
                            aria-label={copy.commandsPage.selectAll}
                          />
                        </div>
                      </th>
                      <th className="h-14 pr-3 align-middle font-medium">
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
                      <th className="h-14 pr-3 align-middle font-medium">
                        {copy.commandsPage.columns.status}
                      </th>
                      <th className="h-14 w-12 pr-4 align-middle">
                        <span className="sr-only">{copy.commandsPage.rowActions}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredCommands.map((row) => {
                      const StatusIcon = CommandStatusIcon[row.status];
                      return (
                        <tr key={row.id} className="align-middle">
                          <td className="px-4 py-5 align-middle">
                            <div className="flex items-center">
                              <Checkbox
                                checked={selectedCommands.has(row.id)}
                                onChange={() => toggleCommand(row.id)}
                                aria-label={`${copy.commandsPage.selectRow} ${row.name}`}
                              />
                            </div>
                          </td>
                          <td className="py-5 pr-3 text-sm font-semibold tabular-nums text-ink">
                            {row.name}
                          </td>
                          <td className="py-5 pr-3 text-sm text-muted">{row.description}</td>
                          <td className="py-5 pr-3 text-sm font-medium tabular-nums text-ink">
                            {formatUzs(String(row.usage))}
                          </td>
                          <td className="py-5 pr-3 text-sm tabular-nums text-ink">
                            {row.conversion}
                          </td>
                          <td className="py-5 pr-3">
                            <span
                              className={cn(
                                "inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold",
                                commandStatusTone[row.status],
                              )}
                            >
                              <StatusIcon className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden />
                              {copy.commandsPage.statuses[row.status]}
                            </span>
                          </td>
                          <td className="py-5 pr-4">
                            <button
                              type="button"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink"
                              aria-label={copy.commandsPage.rowActions}
                            >
                              <MoreHorizontal className="h-4 w-4" strokeWidth={1.75} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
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
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-ink sm:text-base">
                    {copy.activityTitle}
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    {activityValue}{" "}
                    <MetricDelta inline value="0%" />
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SERIES_ORDER.map((key) => {
                    const active = series === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSeries(key)}
                        className={cn(
                          "inline-flex h-8 items-center rounded-full px-3 text-xs font-medium transition-colors",
                          active
                            ? "bg-accent text-on-accent"
                            : "bg-inset text-muted hover:text-ink",
                        )}
                      >
                        {copy.series[key]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <TrendChart
                className="h-[168px] w-full sm:h-[200px]"
                labels={copy.chartLabels}
                values={chartValues}
                ariaLabel={copy.activityTitle}
              />
            </section>

            <section
              className={cn(
                "flex h-full flex-col justify-between gap-5 rounded-2xl p-4 sm:p-5",
                botUiStatus === "active"
                  ? "bg-[color-mix(in_srgb,var(--accent)_12%,var(--surface))]"
                  : "bg-surface",
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-ink">{copy.botName}</h2>
                <span
                  className={cn(
                    "inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-semibold",
                    botUiStatus === "active" &&
                      "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
                    botUiStatus === "degraded" && "bg-inset text-muted",
                    botUiStatus === "stopped" && "bg-inset text-muted",
                  )}
                >
                  {botUiStatus === "active"
                    ? copy.active
                    : botUiStatus === "degraded"
                      ? copy.degraded
                      : copy.stopped}
                </span>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-medium text-muted">{copy.tokenLabel}</p>
                <div className="flex items-center gap-2 rounded-full bg-inset px-3 py-2">
                  <p className="min-w-0 flex-1 text-sm tabular-nums tracking-wider text-ink">
                    {tokenMasked}
                  </p>
                  <button
                    type="button"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:text-ink"
                    aria-label={copy.copyToken}
                    onClick={() => void copyToken()}
                  >
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Button
                  type="button"
                  variant={botRunning ? "danger" : "success"}
                  loading={botBusy}
                  disabled={botBusy}
                  className="h-10 w-full rounded-full text-sm"
                  onClick={() => void toggleBotRunning()}
                >
                  {botRunning ? copy.stopBot : copy.startBot}
                </Button>
                {openBotHref ? (
                  <Button
                    href={openBotHref}
                    target="_blank"
                    rel="noreferrer"
                    variant="outline"
                    className="h-10 w-full rounded-full text-sm"
                  >
                    {copy.openBot}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    disabled
                    className="h-10 w-full rounded-full text-sm opacity-60"
                  >
                    {copy.openBot}
                  </Button>
                )}
              </div>
            </section>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <section className="rounded-2xl bg-surface p-4 sm:p-5">
              <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">
                {copy.commandsTitle}
              </h2>
              {popularCommands.length === 0 ? (
                <PanelEmptyState
                  icon={DASHBOARD_NAV_ICONS.bot}
                  title={copy.empty.commands.title}
                  description={copy.empty.commands.description}
                />
              ) : (
                <ul className="space-y-5">
                  {popularCommands.map((item) => (
                    <li key={item.name}>
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium tabular-nums text-ink">{item.name}</span>
                        <span className="text-muted tabular-nums">{item.percent}%</span>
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

            <section className="rounded-2xl bg-surface p-4 sm:p-5">
              <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">
                {copy.eventsTitle}
              </h2>
              {(eventsData?.items?.length ?? 0) === 0 ? (
                <PanelEmptyState
                  icon={BarChart3}
                  title={copy.empty.events.title}
                  description={copy.empty.events.description}
                />
              ) : (
                <ul className="space-y-3">
                  {(eventsData?.items ?? []).map((event) => (
                    <li
                      key={event.id}
                      className="flex items-start justify-between gap-3 text-sm"
                    >
                      <span className="min-w-0 text-ink">
                        {formatEventTitle(event.kind, event.ref)}
                      </span>
                      <span className="shrink-0 text-xs text-muted">
                        {event.at
                          ? formatLocaleDateTime(event.at, locale)
                          : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
