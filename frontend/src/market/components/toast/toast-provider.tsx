"use client";

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";

import { AppToaster } from "@/market/components/toaster";
import { dictionaries } from "@/market/lib/i18n";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { showToast as emitToast, type ToastType } from "@/market/lib/toast-store";
import { TOAST_MESSAGE_KEYS, type ToastMessageId } from "@/market/lib/toast";

type ToastContextValue = {
  /** Localized preset toast (e.g. added to bag). */
  toast: (messageId: ToastMessageId, type?: ToastType) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const { locale } = useClientLocale();
  const copy = dictionaries[locale];

  const toast = useCallback(
    (messageId: ToastMessageId, type: ToastType = "success") => {
      const label = copy[TOAST_MESSAGE_KEYS[messageId]];
      if (!label) return;
      // skipDedupe — StarPay copy feedback: each tap prepends a toast; stack animates out.
      emitToast(label, type, 2200, undefined, true);
    },
    [copy],
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <AppToaster />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}

export { emitToast as showToast };
