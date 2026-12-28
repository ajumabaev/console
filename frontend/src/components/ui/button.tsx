"use client";

import { Loader2 } from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { LocalizedLink } from "@/components/ui/localized-link";
import { cn } from "@/lib/cn";

type Variant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "accent"
  | "onAccent"
  | "danger"
  | "success";

const variants: Record<Variant, string> = {
  primary: "bg-cta text-on-cta hover:opacity-90",
  secondary: "bg-surface text-ink hover:bg-surface/80",
  // Inset fill: readable nested gray inside surface boxes (light + dark).
  outline: "bg-inset text-ink hover:opacity-90",
  ghost: "bg-transparent text-ink hover:bg-surface",
  accent: "bg-accent text-on-accent hover:opacity-90",
  onAccent: "bg-canvas text-ink hover:opacity-90",
  danger: "bg-danger text-on-accent hover:opacity-90",
  success: "bg-success text-black hover:opacity-90",
};

type CommonProps = {
  children: ReactNode;
  variant?: Variant;
  className?: string;
  /** Keeps label width, overlays spinner, lowers opacity. */
  loading?: boolean;
};

type ButtonAsButton = CommonProps &
  Omit<ComponentPropsWithoutRef<"button">, "className" | "children"> & {
    href?: undefined;
  };

type ButtonAsLink = CommonProps & {
  href: string;
} & Omit<ComponentPropsWithoutRef<"a">, "className" | "children" | "href">;

export type ButtonProps = ButtonAsButton | ButtonAsLink;

const base =
  "relative inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold tracking-tight transition-[color,background-color,opacity] duration-200 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-60";

function ButtonContent({
  loading,
  children,
}: {
  loading?: boolean;
  children: ReactNode;
}) {
  if (!loading) return children;

  return (
    <>
      <span className="invisible inline-flex items-center justify-center gap-2" aria-hidden>
        {children}
      </span>
      {/* Center via flex — never combine translate + rotate on the same node. */}
      <span
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
        aria-hidden
      >
        <Loader2 className="storebox-spinner h-5 w-5" strokeWidth={2.25} />
      </span>
    </>
  );
}

function isInternalHref(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//");
}

export function Button(props: ButtonProps) {
  const { children, variant = "primary", className, loading = false, ...rest } =
    props;
  const classes = cn(base, variants[variant], className);

  if ("href" in rest && rest.href !== undefined) {
    const { href, ...linkRest } = rest;
    const linkClass = cn(classes, loading && "pointer-events-none opacity-60");

    if (isInternalHref(href)) {
      return (
        <LocalizedLink
          href={href}
          className={linkClass}
          aria-busy={loading || undefined}
          {...linkRest}
        >
          <ButtonContent loading={loading}>{children}</ButtonContent>
        </LocalizedLink>
      );
    }

    return (
      <a
        href={href}
        className={linkClass}
        aria-busy={loading || undefined}
        {...linkRest}
      >
        <ButtonContent loading={loading}>{children}</ButtonContent>
      </a>
    );
  }

  const buttonRest = rest as ButtonAsButton;
  const {
    type,
    disabled,
    // Prevent spread from overriding loading-disabled / type.
    ...safeButtonRest
  } = buttonRest;

  return (
    <button
      type={type ?? "button"}
      className={cn(classes, loading && "opacity-60")}
      disabled={Boolean(disabled) || loading}
      aria-busy={loading || undefined}
      {...safeButtonRest}
    >
      <ButtonContent loading={loading}>{children}</ButtonContent>
    </button>
  );
}
