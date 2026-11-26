"use client";

import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/cn";
import {
  dismissToast,
  getActiveToasts,
  subscribeToast,
  type ToastItem,
  type ToastType,
} from "@/lib/toast-store";

const TOAST_ICON: Record<
  ToastType,
  { Icon: typeof CheckCircle2; tint: string }
> = {
  success: { Icon: CheckCircle2, tint: "var(--success)" },
  error: { Icon: XCircle, tint: "var(--danger)" },
  warning: { Icon: AlertTriangle, tint: "#f59e0b" },
  info: { Icon: Info, tint: "var(--accent)" },
};

function ToastItemUI({ toast, index }: { toast: ToastItem; index: number }) {
  useEffect(() => {
    const timer = window.setTimeout(() => dismissToast(toast.id), toast.duration);
    return () => window.clearTimeout(timer);
  }, [toast.id, toast.duration]);

  const { Icon, tint } = TOAST_ICON[toast.type];

  return (
    <div
      className={cn(
        "pointer-events-auto absolute inset-x-0",
        index === 0 && "z-30 animate-toast-in",
        index === 1 &&
          "z-20 translate-y-3 scale-[0.97] opacity-95 transition-[opacity,transform] duration-150 ease-out",
        index >= 2 &&
          "z-10 translate-y-6 scale-[0.94] opacity-0 transition-[opacity,transform] duration-150 ease-out",
      )}
      role={toast.type === "error" ? "alert" : "status"}
    >
      <div className="flex w-full items-center gap-3 rounded-full border border-ink/10 bg-surface px-3 py-3 text-ink shadow-[0_8px_28px_rgb(0_0_0/0.12)] dark:shadow-[0_8px_28px_rgb(0_0_0/0.45)]">
        <span
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
          style={{
            backgroundColor: `color-mix(in srgb, ${tint} 18%, transparent)`,
            color: tint,
          }}
          aria-hidden
        >
          <Icon className="h-4 w-4" strokeWidth={2.25} />
        </span>
        <p className="min-w-0 flex-1 text-sm font-medium leading-snug">
          {toast.message}
        </p>
      </div>
    </div>
  );
}

export function AppToaster() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setToasts(getActiveToasts());
    return subscribeToast(() => setToasts(getActiveToasts()));
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div
      className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-[200] flex justify-center px-4"
      aria-live="polite"
      aria-atomic="true"
    >
      <div className="relative w-full max-w-sm min-h-12">
        {toasts.slice(0, 3).map((toast, index) => (
          <ToastItemUI key={toast.id} toast={toast} index={index} />
        ))}
      </div>
    </div>,
    document.body,
  );
}
