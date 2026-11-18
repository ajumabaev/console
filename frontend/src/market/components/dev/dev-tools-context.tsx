"use client";

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

const FORCE_SKELETON_KEY = "storebox-dev:force-skeleton";

type DevToolsContextValue = {
  forceSkeleton: boolean;
  setForceSkeleton: (value: boolean) => void;
};

const DevToolsContext = createContext<DevToolsContextValue | null>(null);

function readForceSkeleton(): boolean {
  try {
    return window.sessionStorage.getItem(FORCE_SKELETON_KEY) === "1";
  } catch {
    return false;
  }
}

function writeForceSkeleton(value: boolean) {
  try {
    window.sessionStorage.setItem(FORCE_SKELETON_KEY, value ? "1" : "0");
  } catch {
    // ignore
  }
}

export function DevToolsProvider({ children }: { children: ReactNode }) {
  const [forceSkeleton, setForceSkeletonState] = useState(false);

  useLayoutEffect(() => {
    setForceSkeletonState(readForceSkeleton());
  }, []);

  const setForceSkeleton = useCallback((value: boolean) => {
    setForceSkeletonState(value);
    writeForceSkeleton(value);
  }, []);

  const value = useMemo(
    () => ({ forceSkeleton, setForceSkeleton }),
    [forceSkeleton, setForceSkeleton],
  );

  return <DevToolsContext.Provider value={value}>{children}</DevToolsContext.Provider>;
}

export function useDevTools() {
  return useContext(DevToolsContext);
}

export function useForceSkeleton() {
  return useDevTools()?.forceSkeleton ?? false;
}
