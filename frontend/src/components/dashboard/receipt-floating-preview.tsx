"use client";

import { Loader2, X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/cn";
import { orderPaymentReceiptApiPath } from "@/lib/api-queries";

type ReceiptFloatingPreviewProps = {
  open: boolean;
  src: string | null;
  loading?: boolean;
  imageError?: boolean;
  onClose: () => void;
  onImageError?: () => void;
  closeLabel: string;
};

export function ReceiptFloatingPreview({
  open,
  src,
  loading = false,
  imageError = false,
  onClose,
  onImageError,
  closeLabel,
}: ReceiptFloatingPreviewProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="pointer-events-none absolute inset-0 bg-black/50"
        aria-hidden
      />
      <button
        type="button"
        aria-label={closeLabel}
        className={cn(
          "pointer-events-auto absolute right-4 top-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full",
          "bg-surface/95 text-ink shadow-sm ring-1 ring-border transition-opacity hover:opacity-90",
          "sm:right-6 sm:top-6",
        )}
        onClick={(event) => {
          event.stopPropagation();
          onClose();
        }}
      >
        <X className="h-5 w-5" strokeWidth={2.25} aria-hidden />
      </button>
      {loading || !src ? (
        <div
          className="pointer-events-auto relative flex min-h-[12rem] min-w-[12rem] items-center justify-center rounded-card bg-surface p-8"
          onClick={(event) => event.stopPropagation()}
        >
          <Loader2 className="h-8 w-8 animate-spin text-ink" aria-hidden />
        </div>
      ) : imageError ? (
        <div
          className="pointer-events-auto rounded-card bg-surface px-6 py-4 text-sm text-muted"
          onClick={(event) => event.stopPropagation()}
        >
          Preview unavailable
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className="pointer-events-auto relative max-h-[min(88dvh,calc(100dvh-2rem))] max-w-[min(100%,42rem)] object-contain"
          onClick={(event) => event.stopPropagation()}
          onError={() => onImageError?.()}
        />
      )}
    </div>,
    document.body,
  );
}

export function orderPaymentReceiptSrc(orderId: number): string {
  return orderPaymentReceiptApiPath(orderId);
}