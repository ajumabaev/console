"use client";

import { Spinner } from "@/market/components/ui/spinner";

export function OrderCreatingCenter({ message }: { message: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-stone px-6">
      <Spinner size={56} className="text-gold" />
      <p className="mt-6 font-sans text-[14px] font-medium tracking-body text-muted">{message}</p>
    </div>
  );
}