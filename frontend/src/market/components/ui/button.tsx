import type { ButtonHTMLAttributes, ReactNode } from "react";

import { Spinner } from "@/market/components/ui/spinner";
import { cn } from "@/market/lib/cn";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "inverse";
  size?: "md" | "sm";
  loading?: boolean;
}

export function Button({
  children,
  className,
  variant = "primary",
  size = "md",
  type = "button",
  loading = false,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex items-center justify-center rounded-control font-sans font-semibold tracking-cta transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/35",
        "disabled:pointer-events-none disabled:opacity-50",
        size === "md" && "h-12 px-8 text-[13px]",
        size === "sm" && "h-10 px-5 text-[12px]",
        /* Ink primary — StoreBox conversion */
        variant === "primary" && "bg-cta text-[var(--on-cta)] hover:bg-cta-hover",
        variant === "inverse" && "bg-surface text-ink hover:bg-cream shadow-soft",
        variant === "secondary" && "border border-ink/15 bg-surface text-ink hover:border-gold hover:text-gold",
        variant === "ghost" && "bg-transparent text-ink hover:text-muted",
        className,
      )}
      {...props}
    >
      {loading ? <Spinner size={size === "sm" ? 18 : 22} className="text-current" /> : children}
    </button>
  );
}
