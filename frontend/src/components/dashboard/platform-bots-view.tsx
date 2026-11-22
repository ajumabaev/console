"use client";

import { Bot } from "lucide-react";
import { useMemo, useState } from "react";

import {
  DashboardToolbar,
  DashboardToolbarSearch,
} from "@/components/dashboard/dashboard-toolbar";
import { LocalizedLink } from "@/components/ui/localized-link";
import { StoreScopeFilter } from "@/components/dashboard/store-scope-filter";
import { TableEmptyState } from "@/components/dashboard/table-empty-state";
import { QueryError } from "@/components/dashboard/query-error";
import { TableRowsSkeleton } from "@/components/ui/skeleton";
import { fetchPlatformBotsList } from "@/lib/api-queries";
import { usePlatformStoreScope } from "@/lib/use-platform-store-scope";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { cn } from "@/lib/cn";
import type { Locale } from "@/types/landing";

type PlatformBotsViewProps = {
  locale: Locale;
};

export function PlatformBotsView({ locale }: PlatformBotsViewProps) {
  const { storeId } = usePlatformStoreScope();
  const [query, setQuery] = useState("");
  const [storeMenuOpen, setStoreMenuOpen] = useState(false);
  const cacheKey = `platform:bots:${storeId ?? "all"}`;
  const { data, loading, error, reload } = useCachedQuery(
    cacheKey,
    () =>
      fetchPlatformBotsList({
        store_id: storeId ?? undefined,
        page: 1,
        page_size: 100,
      }),
    { staleMs: 45_000 },
  );

  const rows = useMemo(() => {
    const items = data?.items ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (row) =>
        row.store_name.toLowerCase().includes(q) ||
        row.username.toLowerCase().includes(q) ||
        row.display_name.toLowerCase().includes(q),
    );
  }, [data?.items, query]);

  if (loading && !data) {
    return <TableRowsSkeleton columns={4} label="Loading bots" />;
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
            placeholder="…"
          />
        }
        filters={
          <StoreScopeFilter
            locale={locale}
            open={storeMenuOpen}
            onOpenChange={setStoreMenuOpen}
          />
        }
      />
      {rows.length === 0 ? (
        <TableEmptyState
          icon={Bot}
          title="—"
          description="—"
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-surface">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-inset text-xs text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Store</th>
                <th className="px-4 py-3 font-medium">Bot</th>
                <th className="px-4 py-3 font-medium">Username</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.store_id} className="border-b border-inset/60">
                  <td className="px-4 py-3 text-ink">{row.store_name}</td>
                  <td className="px-4 py-3">
                    <LocalizedLink
                      href={`/dashboard/bots/${row.store_id}`}
                      className="font-medium text-accent hover:underline"
                    >
                      {row.display_name || "—"}
                    </LocalizedLink>
                  </td>
                  <td className="px-4 py-3 text-muted">
                    {row.username ? `@${row.username.replace(/^@/, "")}` : ""}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-semibold",
                        row.is_running
                          ? "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success"
                          : "bg-inset text-muted",
                      )}
                    >
                      {row.is_running ? "Running" : "Stopped"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}