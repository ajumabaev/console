"use client";

import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { showToast } from "@/components/toast/toast-provider";
import { clientToastMessage } from "@/lib/client-toast";
import { selectStore } from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import { invalidateQueryCache } from "@/lib/query-cache";
import type { MeStoreSummary } from "@/types/api";

type StoreSwitcherProps = {
  stores: readonly MeStoreSummary[];
  currentStoreId: number | null;
  label: string;
  className?: string;
};

export function StoreSwitcher({
  stores,
  currentStoreId,
  label,
  className,
}: StoreSwitcherProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<number | null>(null);

  if (stores.length === 0) return null;

  const onChange = (storeId: number) => {
    if (storeId === currentStoreId || busyId !== null) return;
    setBusyId(storeId);
    void (async () => {
      try {
        await selectStore({ store_id: storeId });
        // Drop all tenant-scoped cache (me/stores/dashboard mocks).
        invalidateQueryCache();
        startTransition(() => {
          router.refresh();
        });
      } catch (error) {
        showToast(
          clientToastMessage(error, "Could not switch store. Please try again."),
          "error",
        );
      } finally {
        setBusyId(null);
      }
    })();
  };

  return (
    <label
      className={cn(
        "relative inline-flex min-h-10 max-w-[12rem] items-center sm:max-w-[14rem]",
        className,
      )}
    >
      <span className="sr-only">{label}</span>
      <select
        className={cn(
          "h-10 w-full appearance-none truncate rounded-full bg-surface py-2 pl-3.5 pr-9 text-sm font-medium text-ink outline-none",
          "transition-colors focus-visible:ring-2 focus-visible:ring-accent/40",
          (pending || busyId !== null) && "opacity-60",
        )}
        aria-label={label}
        disabled={pending || busyId !== null}
        value={currentStoreId ?? ""}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (!Number.isFinite(next)) return;
          onChange(next);
        }}
      >
        {currentStoreId === null ? (
          <option value="" disabled>
            {label}
          </option>
        ) : null}
        {stores.map((store) => (
          <option key={store.id} value={store.id}>
            {store.name}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        strokeWidth={1.75}
        aria-hidden
      />
    </label>
  );
}
