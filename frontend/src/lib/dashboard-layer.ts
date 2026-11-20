"use client";

import { useEffect, useId, useRef } from "react";

type LayerListener = (activeId: string | null) => void;

let activeId: string | null = null;
let activeSticky = false;
const listeners = new Set<LayerListener>();

function notify(): void {
  for (const listener of listeners) listener(activeId);
}

/**
 * Exclusive dashboard overlays (menus, panels, modals).
 * Opening a layer closes any other non-sticky layer.
 * Sticky layers (blocking gates) cannot be displaced by lighter ones.
 */
export function claimDashboardLayer(
  id: string,
  options?: { sticky?: boolean },
): boolean {
  const sticky = options?.sticky ?? false;
  if (activeId === id) {
    activeSticky = sticky;
    return true;
  }
  if (activeSticky && !sticky) return false;
  activeId = id;
  activeSticky = sticky;
  notify();
  return true;
}

export function releaseDashboardLayer(id: string): void {
  if (activeId !== id) return;
  activeId = null;
  activeSticky = false;
  notify();
}

export function getActiveDashboardLayer(): string | null {
  return activeId;
}

/**
 * Keep at most one dashboard layer/modal open.
 * When another layer claims exclusivity, `onClose` runs for this one
 * only while it is still open (avoids closing the newly opened layer).
 */
export function useDashboardLayer(
  open: boolean,
  onClose: () => void,
  options?: { id?: string; sticky?: boolean },
): void {
  const reactId = useId();
  const id = options?.id ?? reactId;
  const sticky = options?.sticky ?? false;
  const onCloseRef = useRef(onClose);
  const openRef = useRef(open);
  onCloseRef.current = onClose;
  openRef.current = open;

  useEffect(() => {
    const onActive = (next: string | null) => {
      // Only the currently-open loser closes — never the claimant.
      if (!openRef.current) return;
      if (next !== null && next !== id) onCloseRef.current();
    };
    listeners.add(onActive);
    return () => {
      listeners.delete(onActive);
    };
  }, [id]);

  useEffect(() => {
    if (!open) {
      releaseDashboardLayer(id);
      return;
    }
    const claimed = claimDashboardLayer(id, { sticky });
    if (!claimed) {
      onCloseRef.current();
      return;
    }
    return () => {
      releaseDashboardLayer(id);
    };
  }, [open, id, sticky]);
}
