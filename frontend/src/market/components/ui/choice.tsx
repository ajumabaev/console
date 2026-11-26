import type { ReactNode } from "react";

import { CheckboxMark } from "@/market/components/ui/checkbox";
import { cn } from "@/market/lib/cn";

export function CheckRow({
  checked,
  name,
  className,
  children,
  onChange,
}: {
  checked: boolean;
  name?: string;
  className?: string;
  children: ReactNode;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className={cn("flex min-w-0 cursor-pointer items-center gap-4", className ?? "py-3.5")}>
      <CheckboxMark checked={checked} size="sm" />
      <input
        type="checkbox"
        name={name}
        checked={checked}
        className="sr-only"
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="min-w-0 flex-1 font-sans text-[13px] font-medium tracking-body text-ink sm:text-[14px]">{children}</span>
    </label>
  );
}

export function RadioRow({
  checked,
  name,
  value,
  children,
  disabled,
  onChange,
}: {
  checked: boolean;
  name: string;
  value: string;
  children: ReactNode;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label
      className={cn(
        "flex items-center gap-4 py-3.5",
        disabled ? "cursor-not-allowed opacity-45" : "cursor-pointer",
      )}
    >
      <span
        className={cn(
          "inline-flex h-[1.125rem] w-[1.125rem] shrink-0 items-center justify-center rounded-full border transition-colors",
          checked ? "border-gold bg-gold" : "border-ink/[0.07] bg-surface",
        )}
        aria-hidden
      >
        {checked ? <span className="h-2 w-2 rounded-full bg-[var(--on-gold)]" /> : null}
      </span>
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        className="sr-only"
        onChange={() => {
          if (!disabled) onChange(value);
        }}
      />
      <span className="min-w-0 flex-1 font-sans text-[13px] font-medium tracking-body text-ink sm:text-[14px]">
        {children}
      </span>
    </label>
  );
}
