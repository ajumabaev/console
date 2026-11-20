"use client";

import { ClickPayLogo } from "@/components/dashboard/click-pay-logo";
import { cn } from "@/lib/cn";

/** Dashboard radio row for Click / Payme — accent radio + inset surface. */
export function PaymentMethodRow({
  name,
  value,
  label,
  iconSrc,
  checked,
  degraded,
  onChange,
}: {
  name: string;
  value: string;
  label: string;
  iconSrc?: string;
  checked: boolean;
  degraded?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-2xl border bg-inset px-4 py-3.5 transition-colors",
        checked ? "border-accent" : "border-border",
        degraded && "opacity-55",
      )}
    >
      <span
        className={cn(
          "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
          checked
            ? "border-accent bg-accent"
            : "border-border bg-surface",
        )}
        aria-hidden
      >
        {checked ? (
          <span className="h-2 w-2 rounded-full bg-on-accent" />
        ) : null}
      </span>
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        className="sr-only"
        onChange={() => onChange(value)}
      />
      <span className="min-w-0 flex-1 text-sm font-medium text-ink">{label}</span>
      {value === "click" ? (
        <ClickPayLogo />
      ) : iconSrc ? (
        <img
          src={iconSrc}
          alt=""
          className="h-6 w-auto max-w-[5rem] object-contain object-right"
        />
      ) : null}
    </label>
  );
}
