import type { ReactNode } from "react";

import { cn } from "@/market/lib/cn";

/**
 * StarPay-style empty panel: centered, boxed circular icon, one short line below.
 * Pass `fill` when the parent is a flex column so content sits in the true middle.
 */
export function EmptyState({
  icon,
  description,
  action,
  className,
  fill = false,
}: {
  icon: ReactNode;
  description: string;
  action?: ReactNode;
  className?: string;
  /** Stretch and vertically center inside a flex parent. */
  fill?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex w-full flex-col items-center justify-center gap-3 px-4 text-center",
        // Fill = take only the leftover space of a flex parent. No own min-height: the page
        // chrome (min-h-dvh, header, chips) already fills the screen, so extra height overflowed it.
        fill ? "min-h-0 flex-1 self-stretch py-10" : "py-16",
        className,
      )}
    >
      <span
        className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold"
        aria-hidden
      >
        {icon}
      </span>
      <p className="max-w-[18rem] font-sans text-[14px] font-medium leading-snug tracking-body text-muted sm:text-[15px]">
        {description}
      </p>
      {action ? <div className="mt-5 w-full max-w-xs">{action}</div> : null}
    </div>
  );
}
