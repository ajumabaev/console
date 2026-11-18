"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { DRAWER_LEAVE_MS } from "@/market/components/drawers/side-drawer";

export type OverlayId = "auth" | "contact" | "shipping" | "search" | "size";
export type DrawerId = Extract<OverlayId, "auth" | "contact">;

type OpenDrawerOptions = {
  next?: string;
};

type DrawerContextValue = {
  active: OverlayId | null;
  openOverlay: (id: OverlayId, options?: OpenDrawerOptions) => void;
  openDrawer: (id: DrawerId, options?: OpenDrawerOptions) => void;
  closeDrawer: () => void;
  consumeAuthNext: () => string | null;
};

const DrawerContext = createContext<DrawerContextValue | null>(null);

export function DrawerProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<OverlayId | null>(null);
  const [pending, setPending] = useState<OverlayId | null>(null);
  const activeRef = useRef(active);
  const authNextRef = useRef<string | null>(null);
  activeRef.current = active;

  const openOverlay = useCallback((id: OverlayId, options?: OpenDrawerOptions) => {
    if (id === "auth") authNextRef.current = options?.next ?? null;
    const current = activeRef.current;
    if (current === id) return;
    if (current) {
      setPending(id);
      setActive(null);
      return;
    }
    setPending(null);
    setActive(id);
  }, []);

  const closeDrawer = useCallback(() => {
    setPending(null);
    setActive(null);
  }, []);

  const consumeAuthNext = useCallback(() => {
    const next = authNextRef.current;
    authNextRef.current = null;
    return next;
  }, []);

  useEffect(() => {
    if (active !== null || pending === null) return;
    const timer = window.setTimeout(() => {
      setActive(pending);
      setPending(null);
    }, DRAWER_LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [active, pending]);

  useEffect(() => {
    const sync = () => {
      if (window.location.hash === "#contact") openOverlay("contact");
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [openOverlay]);

  const value = useMemo(
    () => ({
      active,
      openOverlay,
      openDrawer: openOverlay,
      closeDrawer,
      consumeAuthNext,
    }),
    [active, openOverlay, closeDrawer, consumeAuthNext],
  );

  return <DrawerContext.Provider value={value}>{children}</DrawerContext.Provider>;
}

export function useDrawer() {
  const ctx = useContext(DrawerContext);
  if (!ctx) throw new Error("useDrawer must be used within DrawerProvider");
  return ctx;
}
