"use client";

import { useEffect, useState } from "react";

import { StatusPage } from "@/market/components/status-page";
import { useClientLocale } from "@/market/lib/use-client-locale";

const SHOW_MS = 1200;

/** Brief market status before chunk hard-reload. */
export function ChunkReloadOverlay() {
  const { locale } = useClientLocale();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onPending = () => setVisible(true);
    window.addEventListener("storebox:chunk-reload-pending", onPending);
    return () => window.removeEventListener("storebox:chunk-reload-pending", onPending);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const id = window.setTimeout(() => setVisible(false), SHOW_MS);
    return () => window.clearTimeout(id);
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[120] bg-cream">
      <StatusPage kind="maintenance" locale={locale} className="min-h-dvh" />
    </div>
  );
}