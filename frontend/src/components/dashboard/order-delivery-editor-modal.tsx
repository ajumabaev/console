"use client";

import { X } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { showToast } from "@/components/toast/toast-provider";
import { cn } from "@/lib/cn";
import { useDashboardLayer } from "@/lib/dashboard-layer";
import type { OrderDetailDelivery } from "@/types/api";

export type OrderDeliveryEditorCopy = {
  title: string;
  tashkentOnly: string;
  modeFree: string;
  modeFixed: string;
  modeUnknown: string;
  price: string;
  currency: string;
  priceRequired: string;
  fillData: string;
  primary: string;
  cancel: string;
};

export type OrderDeliveryMode = "free" | "fixed" | "unknown";

export type OrderDeliveryEditorResult = {
  mode: OrderDeliveryMode;
  price: string;
};

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

function deliveryToMode(delivery: OrderDetailDelivery): OrderDeliveryMode {
  if (delivery.cost_unknown) return "unknown";
  const cost = (delivery.cost ?? "").replace(/\D/g, "");
  if (!cost || /^0+$/.test(cost)) return "free";
  return "fixed";
}

function deliveryToPrice(delivery: OrderDetailDelivery): string {
  if (deliveryToMode(delivery) !== "fixed") return "";
  return digitsOnly(delivery.cost).replace(/^0+(?=\d)/, "") || "";
}

type OrderDeliveryEditorModalProps = {
  open: boolean;
  copy: OrderDeliveryEditorCopy;
  delivery: OrderDetailDelivery;
  /** When false, only free + fixed (complete flow). */
  allowUnknown?: boolean;
  submitting?: boolean;
  onSubmit: (result: OrderDeliveryEditorResult) => void | Promise<void>;
  onClose: () => void;
};

export function OrderDeliveryEditorModal({
  open,
  copy,
  delivery,
  allowUnknown = true,
  submitting = false,
  onSubmit,
  onClose,
}: OrderDeliveryEditorModalProps) {
  const titleId = useId();
  const [mode, setMode] = useState<OrderDeliveryMode>("free");
  const [price, setPrice] = useState("");
  const [priceError, setPriceError] = useState<string | null>(null);

  useDashboardLayer(open, onClose);

  useEffect(() => {
    if (!open) return;
    let initialMode = deliveryToMode(delivery);
    if (!allowUnknown && initialMode === "unknown") {
      initialMode = "free";
    }
    setMode(initialMode);
    setPrice(deliveryToPrice(delivery));
    setPriceError(null);
  }, [allowUnknown, delivery, open]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, submitting, onClose]);

  if (!open) return null;

  const fieldClass =
    "w-full rounded-2xl bg-inset px-3.5 py-2.5 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:cursor-not-allowed";

  const handleSubmit = () => {
    if (mode === "fixed") {
      const cleaned = digitsOnly(price);
      if (!cleaned || Number(cleaned) <= 0) {
        setPriceError(copy.priceRequired);
        showToast(copy.fillData, "error");
        return;
      }
      setPriceError(null);
      void Promise.resolve(onSubmit({ mode: "fixed", price: cleaned })).catch(
        () => {},
      );
      return;
    }
    setPriceError(null);
    void Promise.resolve(
      onSubmit({ mode, price: mode === "free" ? "0" : "" }),
    ).catch(() => {});
  };

  const modes: { id: OrderDeliveryMode; label: string }[] = [
    { id: "free", label: copy.modeFree },
    { id: "fixed", label: copy.modeFixed },
    ...(allowUnknown ? [{ id: "unknown" as const, label: copy.modeUnknown }] : []),
  ];

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/55"
        aria-label={copy.cancel}
        disabled={submitting}
        onClick={() => {
          if (!submitting) onClose();
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex w-full max-h-[min(92dvh,40rem)] max-w-lg flex-col overflow-hidden rounded-t-2xl bg-surface sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 px-4 pt-4 pb-2 sm:px-5 sm:pt-5">
          <h2
            id={titleId}
            className="font-display text-lg font-semibold tracking-tight text-ink sm:text-xl"
          >
            {copy.title}
          </h2>
          <button
            type="button"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink disabled:opacity-50"
            aria-label={copy.cancel}
            disabled={submitting}
            onClick={onClose}
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5">
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-muted">{copy.tashkentOnly}</p>

            <div className="flex flex-wrap gap-2">
              {modes.map((item) => {
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setMode(item.id);
                      setPriceError(null);
                    }}
                    className={cn(
                      "rounded-full px-3.5 py-2 text-sm font-semibold transition-colors",
                      active
                        ? "bg-accent text-white"
                        : "bg-inset text-ink hover:opacity-90",
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div
              className={cn(
                "space-y-1.5 transition-opacity",
                mode !== "fixed" && "pointer-events-none opacity-40",
              )}
            >
              <span className="text-xs font-medium text-muted">{copy.price}</span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  value={price}
                  disabled={mode !== "fixed" || submitting}
                  onChange={(e) => {
                    setPrice(digitsOnly(e.target.value));
                    setPriceError(null);
                  }}
                  className={cn(fieldClass, "min-w-0 flex-1")}
                />
                <span className="shrink-0 text-sm font-medium text-muted">
                  {copy.currency}
                </span>
              </div>
              {priceError ? (
                <span className="text-xs text-danger">{priceError}</span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 px-4 pb-4 pt-2 sm:flex-row sm:justify-end sm:px-5 sm:pb-5">
          <Button
            type="button"
            variant="outline"
            className="h-11 rounded-full px-4 text-sm font-semibold sm:min-w-[7rem]"
            disabled={submitting}
            onClick={onClose}
          >
            {copy.cancel}
          </Button>
          <Button
            type="button"
            variant="accent"
            className="h-11 rounded-full text-sm font-semibold sm:min-w-[7rem]"
            loading={submitting}
            disabled={submitting}
            onClick={handleSubmit}
          >
            {copy.primary}
          </Button>
        </div>
      </div>
    </div>
  );
}