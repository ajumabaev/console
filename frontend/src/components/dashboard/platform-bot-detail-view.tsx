"use client";

import { ArrowLeft } from "lucide-react";
import { useEffect, useMemo } from "react";

import { QueryError } from "@/components/dashboard/query-error";
import { TableEmptyState } from "@/components/dashboard/table-empty-state";
import { DASHBOARD_NAV_ICONS } from "@/components/dashboard/dashboard-nav";
import { LocalizedLink } from "@/components/ui/localized-link";
import { TableRowsSkeleton } from "@/components/ui/skeleton";
import { getPlatformPagesCopy } from "@/content/dashboard/platform-pages";
import { fetchPlatformBotsList } from "@/lib/api-queries";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { cn } from "@/lib/cn";
import { usePlatformStoreScope } from "@/lib/use-platform-store-scope";
import type { Locale } from "@/types/landing";

type PlatformBotDetailViewProps = {
  locale: Locale;
  storeId: number;
};

export function PlatformBotDetailView({ locale, storeId }: PlatformBotDetailViewProps) {
  const copy = useMemo(() => getPlatformPagesCopy(locale), [locale]);
  const detail = copy.bots.detail;
  const { setStoreId } = usePlatformStoreScope();

  useEffect(() => {
    setStoreId(storeId);
  }, [storeId, setStoreId]);

  const { data, loading, error, reload } = useCachedQuery(
    `platform:bot:${storeId}`,
    () => fetchPlatformBotsList({ store_id: storeId, page: 1, page_size: 1 }),
    { staleMs: 45_000, platformScope: true },
  );

  const row = data?.items?.[0];

  if (loading && !data) {
    return <TableRowsSkeleton columns={2} label="Loading bot" />;
  }
  if (error && !data) {
    return <QueryError error={error} onRetry={() => void reload()} />;
  }
  if (!row) {
    return (
      <div className="flex flex-col gap-4">
        <LocalizedLink
          href="/dashboard/bots"
          className="inline-flex w-fit items-center gap-2 text-sm font-medium text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {detail.back}
        </LocalizedLink>
        <TableEmptyState
          icon={DASHBOARD_NAV_ICONS.bots}
          title={detail.notFound.title}
          description={detail.notFound.description}
        />
      </div>
    );
  }

  const username = row.username ? `@${row.username.replace(/^@/, "")}` : "—";

  return (
    <div className="flex flex-col gap-4">
      <LocalizedLink
        href="/dashboard/bots"
        className="inline-flex w-fit items-center gap-2 text-sm font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {detail.back}
      </LocalizedLink>

      <div className="rounded-2xl bg-surface p-4 sm:p-6">
        <h1 className="font-sans text-lg font-semibold text-ink">
          {row.display_name || row.store_name}
        </h1>
        <p className="mt-1 text-sm text-muted">{row.store_name}</p>

        <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
          <DetailRow label={detail.fields.store} value={row.store_name} />
          <DetailRow label={detail.fields.displayName} value={row.display_name || "—"} />
          <DetailRow label={detail.fields.username} value={username} />
          <div>
            <dt className="text-xs text-muted">{detail.fields.status}</dt>
            <dd className="mt-1">
              <span
                className={cn(
                  "inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-semibold",
                  row.is_running
                    ? "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success"
                    : "bg-inset text-muted",
                )}
              >
                {row.is_running ? copy.bots.running : copy.bots.stopped}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{detail.fields.token}</dt>
            <dd className="mt-1 text-ink">
              {row.has_token ? detail.fields.tokenOk : detail.fields.tokenMissing}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 font-medium text-ink">{value}</dd>
    </div>
  );
}