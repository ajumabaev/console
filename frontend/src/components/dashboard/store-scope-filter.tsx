"use client";

import { FilterMenu } from "@/components/dashboard/filter-menu";
import { getPlatformFilterCopy } from "@/lib/platform-filters";
import { usePlatformStoreScope } from "@/lib/use-platform-store-scope";
import { fetchStoresList } from "@/lib/api-queries";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { QUERY_KEYS } from "@/lib/query-cache";
import type { Locale } from "@/types/landing";

type StoreScopeFilterProps = {
  locale: Locale;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function StoreScopeFilter({
  locale,
  open,
  onOpenChange,
}: StoreScopeFilterProps) {
  const copy = getPlatformFilterCopy(locale);
  const { storeId, setStoreId } = usePlatformStoreScope();
  const { data: stores } = useCachedQuery(
    QUERY_KEYS.stores,
    () => fetchStoresList(),
    { staleMs: 120_000, bypassStoreGate: true },
  );

  const items = stores?.items ?? [];
  const activeLabel =
    storeId === null
      ? copy.allStores
      : items.find((s) => s.id === storeId)?.name ?? copy.allStores;

  const options = [
    { value: "all", label: copy.allStores },
    ...items.map((s) => ({ value: String(s.id), label: s.name })),
  ];

  return (
    <FilterMenu
      label={activeLabel}
      sheetTitle={copy.storeSheet}
      open={open}
      onOpenChange={onOpenChange}
      options={options}
      value={storeId === null ? "all" : String(storeId)}
      onChange={(value) => {
        if (value === "all") setStoreId(null);
        else setStoreId(Number(value));
        onOpenChange(false);
      }}
    />
  );
}