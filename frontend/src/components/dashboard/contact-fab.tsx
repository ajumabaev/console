"use client";

import { ChatCircle } from "@phosphor-icons/react";

import { cn } from "@/lib/cn";
import { SUPPORT_TELEGRAM_URL } from "@/lib/support-contact";

/** Fixed bottom-right support FAB — accent pill. */
export function DashboardContactFab({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <a
      href={SUPPORT_TELEGRAM_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className={cn(
        "fixed z-30 inline-flex size-12 items-center justify-center",
        "rounded-full bg-accent text-on-accent",
        "shadow-[0_10px_32px_rgb(37_99_235/0.35)] dark:shadow-[0_10px_32px_rgb(0_0_0/0.45)]",
        "transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
        "right-8 bottom-6 sm:right-10 sm:bottom-8 lg:right-12",
        "max-lg:bottom-[max(1.5rem,calc(env(safe-area-inset-bottom,0px)+1.25rem))]",
        "max-lg:right-[max(2rem,calc(env(safe-area-inset-right,0px)+0.5rem))]",
        className,
      )}
    >
      <ChatCircle weight="fill" size={22} aria-hidden />
    </a>
  );
}
