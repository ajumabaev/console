"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type DashboardPageTitleState = {
  override: string | null;
  headerActions: ReactNode | null;
};

type DashboardPageTitleSetters = {
  setOverride: (title: string | null) => void;
  setHeaderActions: (actions: ReactNode | null) => void;
};

const DashboardPageTitleStateContext =
  createContext<DashboardPageTitleState | null>(null);
const DashboardPageTitleSettersContext =
  createContext<DashboardPageTitleSetters | null>(null);

export function DashboardPageTitleProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [override, setOverrideState] = useState<string | null>(null);
  const [headerActions, setHeaderActionsState] = useState<ReactNode | null>(
    null,
  );
  const setOverride = useCallback((title: string | null) => {
    setOverrideState(title);
  }, []);
  const setHeaderActions = useCallback((actions: ReactNode | null) => {
    setHeaderActionsState(actions);
  }, []);

  const state = useMemo(
    () => ({ override, headerActions }),
    [override, headerActions],
  );
  const setters = useMemo(
    () => ({ setOverride, setHeaderActions }),
    [setOverride, setHeaderActions],
  );

  return (
    <DashboardPageTitleSettersContext.Provider value={setters}>
      <DashboardPageTitleStateContext.Provider value={state}>
        {children}
      </DashboardPageTitleStateContext.Provider>
    </DashboardPageTitleSettersContext.Provider>
  );
}

export function useDashboardPageTitleOverride(): string | null {
  return useContext(DashboardPageTitleStateContext)?.override ?? null;
}

export function useDashboardHeaderActions(): ReactNode | null {
  return useContext(DashboardPageTitleStateContext)?.headerActions ?? null;
}

/** Sets topbar title while mounted; clears on unmount. */
export function useSetDashboardPageTitle(title: string | null) {
  const setters = useContext(DashboardPageTitleSettersContext);
  const setOverride = setters?.setOverride;
  useEffect(() => {
    if (!setOverride) return;
    setOverride(title);
    return () => setOverride(null);
  }, [setOverride, title]);
}

/**
 * Renders actions in the topbar (left of notifications) while mounted.
 * Writers subscribe only to setters — updating actions must not re-render
 * the detail view (that looped Maximum update depth exceeded).
 */
export function useSetDashboardHeaderActions(actions: ReactNode | null) {
  const setters = useContext(DashboardPageTitleSettersContext);
  const setHeaderActions = setters?.setHeaderActions;
  useLayoutEffect(() => {
    if (!setHeaderActions) return;
    setHeaderActions(actions);
  });
  useEffect(() => {
    if (!setHeaderActions) return;
    return () => setHeaderActions(null);
  }, [setHeaderActions]);
}
