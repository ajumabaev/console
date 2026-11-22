"use client";

import { useCallback, useSyncExternalStore } from "react";

const SCOPE_KEY = "storebox:platform:store_id";

type Listener = () => void;
const listeners = new Set<Listener>();

function readScope(): number | null {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(SCOPE_KEY);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit() {
  listeners.forEach((l) => l());
}

export function usePlatformStoreScope(): {
  storeId: number | null;
  setStoreId: (id: number | null) => void;
} {
  const storeId = useSyncExternalStore(subscribe, readScope, () => null);

  const setStoreId = useCallback((id: number | null) => {
    if (typeof window === "undefined") return;
    if (id === null) sessionStorage.removeItem(SCOPE_KEY);
    else sessionStorage.setItem(SCOPE_KEY, String(id));
    emit();
  }, []);

  return { storeId, setStoreId };
}