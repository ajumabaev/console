"use client";

import { Monitor } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { FilterMenu } from "@/components/dashboard/filter-menu";
import {
  formatMobileCardTitle,
  MobileTableCard,
  MobileTableCardList,
  MobileTableDetailRow,
} from "@/components/dashboard/mobile-table-cards";
import { QueryError } from "@/components/dashboard/query-error";
import { TableEmptyState } from "@/components/dashboard/table-empty-state";
import { TablePagination } from "@/components/dashboard/table-pagination";
import { TableRowsSkeleton } from "@/components/ui/skeleton";
import type { CustomerEditCopy } from "@/content/dashboard/customer-edit";
import { getFilterCopy } from "@/content/dashboard/filters";
import { fetchCustomerSessions } from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import { formatLocaleDateTime } from "@/lib/format";
import { localizePlace } from "@/lib/localize-place";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { formatShowingLabel } from "@/lib/pagination";
import { QUERY_KEYS } from "@/lib/query-cache";
import { PERIOD_ORDER, type PeriodKey } from "@/lib/table-filters";
import type { CustomerSessionItem } from "@/types/api";
import type { Locale } from "@/types/landing";

const PAGE_SIZE = 5;

type CustomerSessionsTableProps = {
  copy: CustomerEditCopy;
  customerId: number;
  locale: Locale;
};

function formatDuration(
  session: CustomerSessionItem,
  copy: CustomerEditCopy,
): string {
  const startMs = Date.parse(session.started_at);
  const endIso =
    session.ended_at ??
    (session.active ? new Date().toISOString() : session.last_active_at);
  const endMs = Date.parse(endIso);
  if (
    !Number.isFinite(startMs) ||
    !Number.isFinite(endMs) ||
    endMs < startMs
  ) {
    return "—";
  }

  const totalMinutes = Math.floor((endMs - startMs) / 60_000);
  if (totalMinutes < 1) {
    return copy.sessions.durationMinutes.replace("{minutes}", "1");
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) {
    return copy.sessions.durationMinutes.replace(
      "{minutes}",
      String(minutes),
    );
  }
  return copy.sessions.durationHours
    .replace("{hours}", String(hours))
    .replace("{minutes}", String(minutes));
}

function isSessionActive(session: CustomerSessionItem): boolean {
  return session.active || session.ended_at == null;
}

export function CustomerSessionsTable({
  copy,
  customerId,
  locale,
}: CustomerSessionsTableProps) {
  const filters = useMemo(() => getFilterCopy(locale), [locale]);
  const [page, setPage] = useState(1);
  const [period, setPeriod] = useState<PeriodKey>("all");
  const [periodOpen, setPeriodOpen] = useState(false);

  const periodOptions = useMemo(
    () => PERIOD_ORDER.map((value) => ({ value, label: filters.periods[value] })),
    [filters.periods],
  );

  const {
    data,
    loading,
    error,
    reload,
  } = useCachedQuery(
    QUERY_KEYS.customerSessions(customerId, page, period),
    () =>
      fetchCustomerSessions(customerId, {
        page,
        page_size: PAGE_SIZE,
        period,
      }),
    { staleMs: 45_000 },
  );

  useEffect(() => {
    setPage(1);
    setPeriod("all");
  }, [customerId]);

  useEffect(() => {
    setPage(1);
  }, [period]);

  const sessions = data?.items ?? [];
  const pageCount = data
    ? Math.max(1, Math.ceil(data.total / PAGE_SIZE))
    : 1;
  const from = data && data.total > 0 ? (data.page - 1) * PAGE_SIZE + 1 : 0;
  const to = data ? Math.min(data.page * PAGE_SIZE, data.total) : 0;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-ink sm:text-base">
          {copy.sessions.title}
        </h3>
        <FilterMenu
          label={filters.periods[period]}
          sheetTitle={filters.sheetPeriod}
          value={period}
          options={periodOptions}
          open={periodOpen}
          onOpenChange={setPeriodOpen}
          onChange={(value) => setPeriod(value as PeriodKey)}
          align="end"
          buttonClassName="bg-inset"
        />
      </div>

      {!data ? (
        error ? (
          <QueryError
            error={
              error instanceof Error
                ? error
                : new Error(copy.sessions.loadFailed)
            }
            onRetry={() => void reload()}
          />
        ) : (
          <TableRowsSkeleton rows={4} />
        )
      ) : sessions.length === 0 ? (
        <TableEmptyState
          icon={Monitor}
          title={copy.sessions.empty}
          description={copy.sessions.emptyDescription}
          className="bg-transparent px-0 py-10"
        />
      ) : (
        <>
          <MobileTableCardList tone="inset">
            {sessions.map((session) => {
              const active = isSessionActive(session);
              const device = session.device_label.trim() || "—";
              const ip = session.ip_address.trim() || "—";
              const location = session.location.trim()
                ? localizePlace(session.location, locale)
                : "—";
              return (
                <MobileTableCard
                  key={session.id}
                  title={formatMobileCardTitle(
                    copy.sessions.cardTitle,
                    session.id,
                  )}
                >
                  <MobileTableDetailRow
                    label={copy.sessions.columns.device}
                    value={device}
                  />
                  <MobileTableDetailRow
                    label={copy.sessions.columns.ip}
                    value={<span className="tabular-nums">{ip}</span>}
                  />
                  <MobileTableDetailRow
                    label={copy.sessions.columns.location}
                    value={location}
                  />
                  <MobileTableDetailRow
                    label={copy.sessions.columns.started}
                    value={
                      <span className="tabular-nums">
                        {formatLocaleDateTime(session.started_at, locale) ||
                          "—"}
                      </span>
                    }
                  />
                  <MobileTableDetailRow
                    label={copy.sessions.columns.ended}
                    value={
                      active ? (
                        <span
                          className={cn(
                            "inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-semibold",
                            "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
                          )}
                        >
                          {copy.sessions.activeBadge}
                        </span>
                      ) : (
                        <span className="tabular-nums text-muted">
                          {formatLocaleDateTime(session.ended_at, locale) ||
                            "—"}
                        </span>
                      )
                    }
                  />
                  <MobileTableDetailRow
                    label={copy.sessions.columns.duration}
                    value={
                      <span className="tabular-nums">
                        {formatDuration(session, copy)}
                      </span>
                    }
                  />
                </MobileTableCard>
              );
            })}
          </MobileTableCardList>
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-medium text-muted">
                  <th className="pb-3 pr-3 font-medium">
                    {copy.sessions.columns.device}
                  </th>
                  <th className="pb-3 pr-3 font-medium">
                    {copy.sessions.columns.ip}
                  </th>
                  <th className="pb-3 pr-3 font-medium">
                    {copy.sessions.columns.location}
                  </th>
                  <th className="pb-3 pr-3 font-medium">
                    {copy.sessions.columns.started}
                  </th>
                  <th className="pb-3 pr-3 font-medium">
                    {copy.sessions.columns.ended}
                  </th>
                  <th className="pb-3 font-medium">
                    {copy.sessions.columns.duration}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sessions.map((session) => {
                  const active = isSessionActive(session);
                  const device = session.device_label.trim() || "—";
                  const ip = session.ip_address.trim() || "—";
                  const location = session.location.trim()
                    ? localizePlace(session.location, locale)
                    : "—";
                  return (
                    <tr key={session.id}>
                      <td className="py-3.5 pr-3 text-sm text-ink">{device}</td>
                      <td className="py-3.5 pr-3 text-sm tabular-nums text-muted">
                        {ip}
                      </td>
                      <td className="py-3.5 pr-3 text-sm text-muted">
                        {location}
                      </td>
                      <td className="py-3.5 pr-3 text-sm tabular-nums text-muted">
                        {formatLocaleDateTime(session.started_at, locale) ||
                          "—"}
                      </td>
                      <td className="py-3.5 pr-3">
                        {active ? (
                          <span
                            className={cn(
                              "inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-semibold",
                              "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
                            )}
                          >
                            {copy.sessions.activeBadge}
                          </span>
                        ) : (
                          <span className="text-sm tabular-nums text-muted">
                            {formatLocaleDateTime(session.ended_at, locale) ||
                              "—"}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 text-sm tabular-nums text-muted">
                        {formatDuration(session, copy)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {data ? (
            <TablePagination
              page={data.page}
              pageCount={pageCount}
              total={data.total}
              showing={formatShowingLabel(
                copy.sessions.showing,
                copy.sessions.showingTotal,
                {
                  pageCount,
                  total: data.total,
                  from,
                  to,
                },
              )}
              onPageChange={setPage}
              controlsTone="inset"
            />
          ) : null}
        </>
      )}
    </section>
  );
}
