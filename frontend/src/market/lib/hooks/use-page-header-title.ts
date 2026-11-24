"use client";

import { useEffect, useSyncExternalStore } from "react";

import {
  clearHeaderTitleOverride,
  getHeaderTitleState,
  setHeaderTitleHidden,
  setHeaderTitleLoading,
  setHeaderTitleOverride,
  type HeaderTitleState,
  subscribeHeaderTitle,
} from "@/market/lib/header-title-store";

/** Read the page-owned header title override (for AppHeader). */
export function useHeaderTitleState(): HeaderTitleState {
  return useSyncExternalStore(subscribeHeaderTitle, getHeaderTitleState, () => ({
    mode: "idle" as const,
  }));
}

/** While mounted, replace the AppHeader center title. */
export function usePageHeaderTitle(
  title: string | null | undefined,
  opts?: { loading?: boolean; hidden?: boolean },
) {
  const loading = Boolean(opts?.loading);
  const hidden = Boolean(opts?.hidden);

  useEffect(() => {
    if (hidden) {
      setHeaderTitleHidden(true);
      return () => {
        setHeaderTitleHidden(false);
      };
    }
    if (loading) {
      setHeaderTitleLoading();
      return () => {
        clearHeaderTitleOverride();
      };
    }
    const next = (title || "").trim();
    if (!next) {
      clearHeaderTitleOverride();
      return () => {
        clearHeaderTitleOverride();
      };
    }
    setHeaderTitleOverride(next);
    return () => {
      clearHeaderTitleOverride();
    };
  }, [title, loading, hidden]);
}
