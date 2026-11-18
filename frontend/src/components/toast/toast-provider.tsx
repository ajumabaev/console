"use client";

import type { ReactNode } from "react";

import { AppToaster } from "@/components/toast/toaster";
import { showToast } from "@/lib/toast-store";

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <AppToaster />
    </>
  );
}

export { showToast };
