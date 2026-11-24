"use client";

import { useEffect } from "react";

const RELOAD_COOLDOWN_MS = 15_000;
const RELOAD_KEY = "storebox:chunk-reload-at";

function isHydrationMismatch(reason: unknown): boolean {
  const text =
    reason instanceof Error
      ? `${reason.name} ${reason.message}`
      : typeof reason === "string"
        ? reason
        : "";
  const lower = text.toLowerCase();
  return (
    lower.includes("hydration") ||
    lower.includes("418") ||
    lower.includes("did not match") ||
    lower.includes("hydrating")
  );
}

function isChunkLoadError(reason: unknown): boolean {
  if (isHydrationMismatch(reason)) return false;
  const text =
    reason instanceof Error
      ? `${reason.name} ${reason.message}`
      : typeof reason === "string"
        ? reason
        : "";
  const lower = text.toLowerCase();
  return (
    lower.includes("chunkloaderror") ||
    lower.includes("loading chunk") ||
    lower.includes("failed to fetch dynamically imported module") ||
    lower.includes("rsc payload") ||
    lower.includes("failed to fetch rsc") ||
    (lower.includes("failed to fetch") && lower.includes("_next")) ||
    /\/_next\/static\/chunks\//.test(lower)
  );
}

function maybeHardReload(): void {
  try {
    const prev = Number.parseInt(sessionStorage.getItem(RELOAD_KEY) || "0", 10);
    if (prev && Date.now() - prev < RELOAD_COOLDOWN_MS) return;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
  try {
    window.dispatchEvent(new Event("storebox:chunk-reload-pending"));
  } catch {
    /* ignore */
  }
  window.setTimeout(() => window.location.reload(), 450);
}

/**
 * After deploy, stale HTML + missing `/_next/static/chunks` breaks TG soft-nav.
 * One guarded reload per session (StarPay-style pragmatism).
 */
export function MarketChunkRecovery() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      const payload = event.error ?? event.message;
      if (isHydrationMismatch(payload)) {
        if (process.env.NODE_ENV !== "production") {
          console.warn("[storebox] hydration mismatch (no hard reload)", payload);
        }
        return;
      }
      if (!isChunkLoadError(payload)) return;
      event.preventDefault();
      maybeHardReload();
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      if (isHydrationMismatch(event.reason)) return;
      if (!isChunkLoadError(event.reason)) return;
      event.preventDefault();
      maybeHardReload();
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  return null;
}