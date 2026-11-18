"use client";

/**
 * Toast store — StarPay / premium-service behavior:
 * newest prepended, short stack, dedupe window.
 */

export type ToastType = "success" | "error" | "info" | "warning";

export type ToastItem = {
  id: string;
  message: string;
  type: ToastType;
  duration: number;
};

type Listener = () => void;

const DEFAULT_DEDUPE_MS = 2_000;
const recentKeys = new Map<string, number>();
let activeToasts: ToastItem[] = [];
const listeners = new Set<Listener>();
let toastSeq = 0;

function emit() {
  listeners.forEach((listener) => listener());
}

function shouldSkip(key: string, windowMs: number): boolean {
  const now = Date.now();
  const last = recentKeys.get(key);
  if (last !== undefined && now - last < windowMs) return true;
  recentKeys.set(key, now);
  if (recentKeys.size > 64) {
    for (const [k, at] of recentKeys) {
      if (now - at > windowMs) recentKeys.delete(k);
    }
  }
  return false;
}

export function subscribeToast(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getActiveToasts(): ToastItem[] {
  return activeToasts;
}

export function dismissToast(id?: string) {
  if (!id) {
    if (!activeToasts.length) return;
    activeToasts = [];
    emit();
    return;
  }
  const next = activeToasts.filter((toast) => toast.id !== id);
  if (next.length === activeToasts.length) return;
  activeToasts = next;
  emit();
}

/**
 * Show toast (StarPay semantics).
 * Pass `skipDedupe: true` only for intentional repeats (e.g. copy feedback).
 */
export function showToast(
  message: string,
  type: ToastType = "info",
  duration = 2200,
  dedupeKey?: string,
  skipDedupe = false,
) {
  const text = (message || "").trim();
  if (!text) return;

  const fingerprint = `${type}:${text}`;
  const key = (dedupeKey || "").trim() || fingerprint;

  if (!skipDedupe) {
    if (shouldSkip(key, DEFAULT_DEDUPE_MS)) return;
    if (key !== fingerprint && shouldSkip(fingerprint, DEFAULT_DEDUPE_MS)) return;
  }

  toastSeq += 1;
  const id = `t${toastSeq}-${Math.random().toString(36).slice(2, 8)}`;
  activeToasts = [{ id, message: text, type, duration }, ...activeToasts];
  emit();

  window.setTimeout(() => {
    if (activeToasts.length > 2) {
      const last = activeToasts[activeToasts.length - 1];
      if (last) dismissToast(last.id);
    }
  }, 50);
}
