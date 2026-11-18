"use client";

import type { ReactNode } from "react";

import { ActionSheet } from "@/market/components/drawers/action-sheet";

/** Settings overlays — mobile-only ActionSheet. */
export function SettingsOverlay({
  open,
  title,
  onClose,
  onBack,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  onBack?: () => void;
  children: ReactNode;
}) {
  return (
    <ActionSheet
      open={open}
      title={title}
      onClose={onClose}
      onBack={onBack}
      height="min(70dvh, var(--app-height, 100dvh))"
      maxHeight="min(85dvh, var(--app-height, 100dvh))"
      fill
    >
      {children}
    </ActionSheet>
  );
}
