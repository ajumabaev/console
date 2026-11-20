import Image from "next/image";
import Link from "next/link";

import { cn } from "@/lib/cn";

type LogoProps = {
  alt?: string;
  href?: string;
  className?: string;
  size?: "sm" | "md";
  /** Only set on true LCP surfaces (landing hero). Avoids unused preload warnings. */
  priority?: boolean;
  onClick?: () => void;
};

export function Logo({
  alt = "StoreBox",
  href = "/",
  className,
  size = "md",
  priority = false,
  onClick,
}: LogoProps) {
  const icon = size === "sm" ? 24 : 28;
  const text = size === "sm" ? "text-base" : "text-lg";

  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 font-display font-bold tracking-[-0.03em] text-ink",
        text,
        className,
      )}
    >
      <Image
        src="/logo.svg"
        alt=""
        width={icon}
        height={icon}
        className="shrink-0"
        priority={priority}
      />
      <span>{alt}</span>
    </Link>
  );
}
