"use client";

import {
  createContext,
  useContext,
  type ReactNode,
} from "react";

import type { MarketSetup, MePlan } from "@/types/api";

/** Plan gate: no plan or expired — store APIs return 403. */
export function isPlanLocked(plan: MePlan | null | undefined): boolean {
  if (!plan) return false;
  return plan.status === "none" || plan.status === "expired";
}

/**
 * Store-scoped dashboard APIs are safe only after plan + market setup.
 * Mirrors DashboardShell gate logic (forcePlanModal + marketSetup.required).
 */
export function computeStoreQueriesEnabled(
  plan: MePlan | null | undefined,
  forcePlanModal: boolean,
  marketSetup: Pick<MarketSetup, "required"> | null | undefined,
  isPlatformAdmin = false,
): boolean {
  if (isPlatformAdmin) return false;
  if (isPlanLocked(plan) || forcePlanModal) return false;
  if (marketSetup?.required) return false;
  return true;
}

export function computePlatformQueriesEnabled(isPlatformAdmin: boolean): boolean {
  return isPlatformAdmin;
}

/** Module flag for non-React warmers (hover prefetch, idle warmup). */
let storeDataEnabled = false;
let platformDataEnabled = false;

export function setStoreDataEnabled(next: boolean): void {
  storeDataEnabled = next;
}

export function isStoreDataEnabled(): boolean {
  return storeDataEnabled;
}

export function setPlatformDataEnabled(next: boolean): void {
  platformDataEnabled = next;
}

export function isPlatformDataEnabled(): boolean {
  return platformDataEnabled;
}

const StoreQueriesEnabledContext = createContext(true);
const PlatformQueriesEnabledContext = createContext(false);

export function StoreQueriesEnabledProvider({
  value,
  children,
}: {
  value: boolean;
  children: ReactNode;
}) {
  return (
    <StoreQueriesEnabledContext.Provider value={value}>
      {children}
    </StoreQueriesEnabledContext.Provider>
  );
}

export function PlatformQueriesEnabledProvider({
  value,
  children,
}: {
  value: boolean;
  children: ReactNode;
}) {
  return (
    <PlatformQueriesEnabledContext.Provider value={value}>
      {children}
    </PlatformQueriesEnabledContext.Provider>
  );
}

/** React views: skip merchant useCachedQuery until gates pass. */
export function useStoreQueriesEnabled(): boolean {
  return useContext(StoreQueriesEnabledContext);
}

/** Platform admin list APIs (/api/platform/*). */
export function usePlatformQueriesEnabled(): boolean {
  return useContext(PlatformQueriesEnabledContext);
}
