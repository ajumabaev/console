import Image from "next/image";

import { cn } from "@/market/lib/cn";

/** Brand mark — used in splash / status. */
const LOGO_SRC = "/logo.svg";

export function BrandLogo({
  label,
  className,
  priority = false,
}: {
  label: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={LOGO_SRC}
      alt={label}
      width={96}
      height={96}
      priority={priority}
      className={cn("block h-10 w-10 shrink-0 object-contain select-none", className)}
    />
  );
}
