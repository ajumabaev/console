"use client";

import { Store } from "lucide-react";
import { useMemo, useState } from "react";

import {
  DashboardToolbar,
  DashboardToolbarSearch,
} from "@/components/dashboard/dashboard-toolbar";
import { TableEmptyState } from "@/components/dashboard/table-empty-state";
import { QueryError } from "@/components/dashboard/query-error";
import { TableRowsSkeleton } from "@/components/ui/skeleton";
import { fetchStoresList } from "@/lib/api-queries";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { QUERY_KEYS } from "@/lib/query-cache";
import type { Locale } from "@/types/landing";

export function PlatformStoresView({ locale: _locale }: { locale: Locale }) {
  void _locale;
  const [query, setQuery] = useState("");
  const { data, loading, error, reload } = useCachedQuery(
    QUERY_KEYS.stores,
    () => fetchStoresList(),
    { staleMs: 120_000, bypassStoreGate: true },
  );

  const rows = useMemo(() => {
    const items = data?.items ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((row) => row.name.toLowerCase().includes(q));
  }, [data?.items, query]);

  if (loading && !data) {
    return <TableRowsSkeleton columns={2} label="Loading stores" />;
  }
  if (error && !data) {
    return <QueryError error={error} onRetry={() => void reload()} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <DashboardToolbar
        search={
          <DashboardToolbarSearch value={query} onChange={setQuery} placeholder="…" />
        }
      />
      {rows.length === 0 ? (
        <TableEmptyState icon={Store} title="—" description="—" />
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-surface">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-inset text-xs text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">ID</th>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Role</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-inset/60">
                  <td className="px-4 py-3 tabular-nums text-muted">{row.id}</td>
                  <td className="px-4 py-3 font-medium text-ink">{row.name}</td>
                  <td className="px-4 py-3 text-muted">{row.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}