"use client";

import { Check, Clock3, Loader2, MoreHorizontal, Plus, X } from "lucide-react";
import { useMemo, useState } from "react";

import { DASHBOARD_NAV_ICONS } from "@/components/dashboard/dashboard-nav";
import {
  DashboardToolbar,
  DashboardToolbarSearch,
} from "@/components/dashboard/dashboard-toolbar";
import { FilterMenu } from "@/components/dashboard/filter-menu";
import {
  formatMobileCardTitle,
  MobileTableCard,
  MobileTableCardList,
  MobileTableDetailRow,
} from "@/components/dashboard/mobile-table-cards";
import { QueryError } from "@/components/dashboard/query-error";
import { TableEmptyState } from "@/components/dashboard/table-empty-state";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DashboardPageSkeleton } from "@/components/ui/skeleton";
import {
  getBotBroadcastsCopy,
  type BotBroadcastStatusKey,
} from "@/content/dashboard/bot-broadcasts";
import { getFilterCopy } from "@/content/dashboard/filters";
import { fetchBotBroadcasts } from "@/lib/api-queries";
import { peekIsPlatformAdmin } from "@/lib/use-platform-admin";
import { cn } from "@/lib/cn";
import { formatLocaleDate } from "@/lib/format";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { QUERY_KEYS } from "@/lib/query-cache";
import type { Locale } from "@/types/landing";

type BotBroadcastsPanelProps = {
  locale: Locale;
};

const statusTone: Record<BotBroadcastStatusKey, string> = {
  draft: "bg-inset text-muted",
  scheduled: "bg-[color-mix(in_srgb,#0ea5e9_16%,transparent)] text-[#0284c7] dark:text-[#38bdf8]",
  sending: "bg-[color-mix(in_srgb,#eab308_18%,transparent)] text-[#ca8a04] dark:text-[#eab308]",
  sent: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  failed: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
};

const StatusIcon = {
  draft: Clock3,
  scheduled: Clock3,
  sending: Loader2,
  sent: Check,
  failed: X,
} as const;

export function BotBroadcastsPanel({ locale }: BotBroadcastsPanelProps) {
  const isPlatformAdmin = peekIsPlatformAdmin();
  const copy = useMemo(() => getBotBroadcastsCopy(locale), [locale]);
  const filters = useMemo(() => getFilterCopy(locale), [locale]);
  const {
    data,
    loading,
    error,
    reload,
  } = useCachedQuery(QUERY_KEYS.botBroadcasts, () => fetchBotBroadcasts(), {
    staleMs: 45_000,
  });
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | BotBroadcastStatusKey>("all");
  const [statusOpen, setStatusOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());

  const statusOptions = useMemo(
    () => [
      { value: "all", label: copy.statusFilterAll },
      ...(Object.keys(copy.statuses) as BotBroadcastStatusKey[]).map((key) => ({
        value: key,
        label: copy.statuses[key],
      })),
    ],
    [copy.statusFilterAll, copy.statuses],
  );

  const rows = useMemo(
    () =>
      (data?.items ?? []).map((item) => ({
        id: String(item.id),
        title: item.title,
        audience: item.audience || "",
        delivered: item.delivered,
        status: item.status as BotBroadcastStatusKey,
        date: item.at ? formatLocaleDate(item.at, locale) : "",
      })),
    [data?.items, locale],
  );

  const hasData = rows.length > 0;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (status !== "all" && row.status !== status) return false;
      if (!q) return true;
      return (
        row.title.toLowerCase().includes(q) ||
        row.audience.toLowerCase().includes(q)
      );
    });
  }, [rows, query, status]);

  const allSelected =
    filtered.length > 0 && filtered.every((row) => selected.has(row.id));

  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const row of filtered) next.delete(row.id);
      } else {
        for (const row of filtered) next.add(row.id);
      }
      return next;
    });
  };

  const toggleRow = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (loading && !data) {
    return <DashboardPageSkeleton label="Loading broadcasts" />;
  }
  if (error && !data) {
    return <QueryError error={error} onRetry={() => void reload()} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <DashboardToolbar
        search={
          <DashboardToolbarSearch
            value={query}
            onChange={setQuery}
            placeholder={copy.searchPlaceholder}
          />
        }
        filters={
          <FilterMenu
            label={
              status === "all"
                ? copy.statusFilterAll
                : `${filters.statusPrefix}${copy.statuses[status]}`
            }
            sheetTitle={filters.sheetStatus}
            value={status}
            options={statusOptions}
            open={statusOpen}
            onOpenChange={setStatusOpen}
            onChange={(value) =>
              setStatus(value as "all" | BotBroadcastStatusKey)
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
              {copy.add}
            </Button>
          )
        }
      />

      {filtered.length === 0 ? (
        <TableEmptyState
          icon={DASHBOARD_NAV_ICONS.bot}
          title={hasData ? copy.emptyFilter.title : copy.empty.title}
          description={
            hasData ? copy.emptyFilter.description : copy.empty.description
          }
        />
      ) : (
        <>
          <MobileTableCardList>
            {filtered.map((row) => {
              const Icon = StatusIcon[row.status];
              return (
                <MobileTableCard
                  key={row.id}
                  title={formatMobileCardTitle(copy.cardTitle, row.id)}
                >
                  <MobileTableDetailRow
                    label={copy.columns.title}
                    value={row.title}
                  />
                  <MobileTableDetailRow
                    label={copy.columns.audience}
                    value={row.audience}
                  />
                  <MobileTableDetailRow
                    label={copy.columns.delivered}
                    value={
                      <span className="tabular-nums">{row.delivered}</span>
                    }
                  />
                  <MobileTableDetailRow
                    label={copy.columns.status}
                    value={
                      <span
                        className={cn(
                          "inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold",
                          statusTone[row.status],
                        )}
                      >
                        <Icon
                          className={cn(
                            "h-3.5 w-3.5",
                            row.status === "sending" && "storebox-spinner",
                          )}
                          strokeWidth={2.25}
                          aria-hidden
                        />
                        {copy.statuses[row.status]}
                      </span>
                    }
                  />
                  <MobileTableDetailRow
                    label={copy.columns.date}
                    value={row.date}
                  />
                </MobileTableCard>
              );
            })}
          </MobileTableCardList>
          <section className="hidden overflow-hidden rounded-2xl bg-surface lg:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs font-medium text-muted">
                    <th className="h-14 w-12 px-4 align-middle">
                      <div className="flex items-center">
                        <Checkbox
                          checked={allSelected}
                          onChange={toggleAll}
                          aria-label={copy.selectAll}
                        />
                      </div>
                    </th>
                    <th className="h-14 pr-3 align-middle font-medium">{copy.columns.title}</th>
                    <th className="h-14 pr-3 align-middle font-medium">{copy.columns.audience}</th>
                    <th className="h-14 pr-3 align-middle font-medium">{copy.columns.delivered}</th>
                    <th className="h-14 pr-3 align-middle font-medium">{copy.columns.status}</th>
                    <th className="h-14 pr-3 align-middle font-medium">{copy.columns.date}</th>
                    <th className="h-14 w-12 pr-4 align-middle">
                      <span className="sr-only">{copy.rowActions}</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((row) => {
                    const Icon = StatusIcon[row.status];
                    return (
                      <tr key={row.id} className="align-middle">
                        <td className="px-4 py-5 align-middle">
                          <div className="flex items-center">
                            <Checkbox
                              checked={selected.has(row.id)}
                              onChange={() => toggleRow(row.id)}
                              aria-label={`${copy.selectRow} ${row.title}`}
                            />
                          </div>
                        </td>
                        <td className="py-5 pr-3 text-sm font-medium text-ink">{row.title}</td>
                        <td className="py-5 pr-3 text-sm text-muted">{row.audience}</td>
                        <td className="py-5 pr-3 text-sm tabular-nums text-ink">{row.delivered}</td>
                        <td className="py-5 pr-3">
                          <span
                            className={cn(
                              "inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold",
                              statusTone[row.status],
                            )}
                          >
                            <Icon
                              className={cn(
                                "h-3.5 w-3.5",
                                row.status === "sending" && "storebox-spinner",
                              )}
                              strokeWidth={2.25}
                              aria-hidden
                            />
                            {copy.statuses[row.status]}
                          </span>
                        </td>
                        <td className="py-5 pr-3 text-sm text-muted">{row.date}</td>
                        <td className="py-5 pr-4">
                          <button
                            type="button"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink"
                            aria-label={copy.rowActions}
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
        </>
      )}
    </div>
  );
}
