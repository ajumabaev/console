"use client";

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";

import {
  clearBottomCta,
  getBottomCta,
  setBottomCta,
  subscribeBottomCta,
  type BottomCtaQuantity,
  type BottomCtaSecondary,
} from "@/market/lib/bottom-cta-store";

/** Read the currently registered bottom CTA (for MobileBottomNav). */
export function useBottomCtaState() {
  return useSyncExternalStore(subscribeBottomCta, getBottomCta, () => null);
}

/**
 * Register a page-owned CTA that replaces the default bottom nav while mounted.
 * When `enabled` is false the CTA is cleared (default nav shows).
 *
 * Updates patch the store in place — cleanup only runs on unmount / disable so
 * MobileBottomNav never flashes back to default tabs between dependency changes.
 */
export function useBottomCta(opts: {
  enabled?: boolean;
  label: string;
  sublabel?: string;
  disabled?: boolean;
  loading?: boolean;
  onClick: () => void;
  variant?: "primary" | "secondary";
  accent?: boolean;
  secondary?: BottomCtaSecondary;
  secondaryFirst?: boolean;
  quantity?: BottomCtaQuantity;
  detail?: string;
  detailValue?: string;
  keepTabs?: boolean;
  stack?: boolean;
}) {
  const {
    enabled = true,
    label,
    sublabel,
    disabled = false,
    loading = false,
    onClick,
    variant = "primary",
    accent = false,
    secondary,
    secondaryFirst = false,
    quantity,
    detail,
    detailValue,
    keepTabs = false,
    stack = false,
  } = opts;

  const onClickRef = useRef(onClick);
  const secondaryRef = useRef(secondary);
  const quantityRef = useRef(quantity);
  useLayoutEffect(() => {
    onClickRef.current = onClick;
    secondaryRef.current = secondary;
    quantityRef.current = quantity;
  }, [onClick, secondary, quantity]);

  useEffect(() => {
    if (!enabled) {
      clearBottomCta();
      return;
    }

    const secondaryState = secondaryRef.current;
    const quantityState = quantityRef.current;
    setBottomCta({
      label,
      sublabel,
      disabled,
      loading,
      onClick: () => onClickRef.current(),
      variant,
      accent,
      secondary: secondaryState
        ? {
            ...secondaryState,
            onClick: () => secondaryRef.current?.onClick(),
          }
        : undefined,
      secondaryFirst,
      quantity: quantityState
        ? {
            ...quantityState,
            onChange: (next: number) => quantityRef.current?.onChange(next),
          }
        : undefined,
      detail,
      detailValue,
      keepTabs,
      stack,
    });
  }, [
    enabled,
    label,
    sublabel,
    disabled,
    loading,
    variant,
    accent,
    secondaryFirst,
    // Identity of secondary/quantity objects — content synced via refs above.
    secondary,
    quantity,
    detail,
    detailValue,
    keepTabs,
    stack,
  ]);

  useEffect(() => {
    return () => {
      clearBottomCta();
    };
  }, []);
}
