"use client";

import { X } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { showToast } from "@/components/toast/toast-provider";
import { cn } from "@/lib/cn";
import { useDashboardLayer } from "@/lib/dashboard-layer";
import type { StoreDeliverySettings } from "@/types/api";

export type DeliverySettingsModalCopy = {
  title: string;
  freeDelivery: string;
  tashkentOnly: string;
  price: string;
  currency: string;
  priceRequired: string;
  save: string;
  cancel: string;
  fillData: string;
  saveFailed: string;
  saved: string;
};

export type DeliverySettingsPayload = {
  free: boolean;
  price: string;
};

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

function Switch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={cn(
        "relative h-7 w-12 shrink-0 rounded-full transition-colors",
        checked ? "bg-accent" : "bg-canvas",
        disabled && "cursor-not-allowed opacity-50",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 h-6 w-6 rounded-full bg-white transition-transform",
          checked ? "left-5" : "left-0.5",
        )}
      />
    </button>
  );
}

const fieldClass =
  "w-full rounded-2xl bg-inset px-3.5 py-2.5 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:cursor-not-allowed";

type DeliverySettingsModalProps = {
  open: boolean;
  copy: DeliverySettingsModalCopy;
  initial: StoreDeliverySettings | null;
  submitting?: boolean;
  onSave: (payload: DeliverySettingsPayload) => void | Promise<void>;
  onClose: () => void;
};

export function DeliverySettingsModal({
  open,
  copy,
  initial,
  submitting = false,
  onSave,
  onClose,
}: DeliverySettingsModalProps) {
  const titleId = useId();
  const [free, setFree] = useState(true);
  const [price, setPrice] = useState("");
  const [baselineFree, setBaselineFree] = useState(true);
  const [baselinePrice, setBaselinePrice] = useState("");
  const [priceError, setPriceError] = useState<string | null>(null);

  useDashboardLayer(open, onClose);

  useEffect(() => {
    if (!open) return;
    const nextFree = initial?.free ?? true;
    const nextPrice = digitsOnly(String(initial?.price ?? "0")).replace(/^0+(?=\d)/, "") || "";
    const storedPrice = nextFree ? "" : nextPrice;
    setFree(nextFree);
    setPrice(storedPrice);
    setBaselineFree(nextFree);
    setBaselinePrice(storedPrice);
    setPriceError(null);
  }, [open, initial?.free, initial?.price]);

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

  const dirty = free !== baselineFree || (!free && price !== baselinePrice);

  const handleSubmit = () => {
    if (free) {
      setPriceError(null);
      void Promise.resolve(onSave({ free: true, price: "0" })).catch(() => {
        /* parent toasts */
      });
      return;
    }
    const cleaned = digitsOnly(price);
    if (!cleaned || Number(cleaned) <= 0) {
      setPriceError(copy.priceRequired);
      showToast(copy.fillData, "error");
      return;
    }
    setPriceError(null);
    void Promise.resolve(onSave({ free: false, price: cleaned })).catch(() => {
      /* parent toasts */
    });
  };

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

            <div className="flex items-center justify-between gap-3 rounded-2xl bg-inset px-3.5 py-3">
              <span className="text-sm font-medium text-ink">{copy.freeDelivery}</span>
              <Switch
                checked={free}
                disabled={submitting}
                label={copy.freeDelivery}
                onChange={() => {
                  setFree((prev) => !prev);
                  setPriceError(null);
                }}
              />
            </div>

            <div
              className={cn(
                "space-y-1.5 transition-opacity",
                free && "pointer-events-none opacity-40",
              )}
            >
              <span className="text-xs font-medium text-muted">{copy.price}</span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  value={price}
                  disabled={free || submitting}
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
            disabled={submitting || !dirty}
            onClick={handleSubmit}
          >
            {copy.save}
          </Button>
        </div>
      </div>
    </div>
  );
}
