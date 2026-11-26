"use client";

import { Check } from "@phosphor-icons/react";
import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/market/lib/cn";

/** Market checkbox mark — round, cream surface, accent fill when on. */
export function CheckboxMark({
  checked,
  className,
  size = "md",
}: {
  checked: boolean;
  className?: string;
  size?: "sm" | "md";
}) {
  const box = size === "sm" ? "h-[1.125rem] w-[1.125rem]" : "h-5 w-5";
  const icon = size === "sm" ? 12 : 14;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border transition-colors",
        box,
        checked
          ? "border-gold bg-gold text-[var(--on-gold)]"
          : "border-ink/[0.07] bg-surface text-transparent",
        className,
      )}
      aria-hidden
    >
      {checked ? <Check weight="bold" size={icon} className="pointer-events-none" /> : null}
    </span>
  );
}

export function CheckboxButton({
  checked,
  className,
  size = "md",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  checked: boolean;
  size?: "sm" | "md";
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      className={cn(
        "inline-flex shrink-0 items-center justify-center border-0 bg-transparent p-0",
        "disabled:cursor-not-allowed disabled:opacity-40",
        className,
      )}
      {...props}
    >
      <CheckboxMark checked={checked} size={size} />
    </button>
  );
}
