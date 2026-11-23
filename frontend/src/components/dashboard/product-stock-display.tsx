"use client";

import { isUnlimitedProductStock } from "@/lib/product-stock";

type ProductStockDisplayProps = {
  stock: number;
  unlimitedLabel: string;
};

/** Matches products list table — unlimited stock badge vs numeric qty. */
export function ProductStockDisplay({
  stock,
  unlimitedLabel,
}: ProductStockDisplayProps) {
  if (isUnlimitedProductStock(stock)) {
    return (
      <span className="inline-flex min-h-7 items-center rounded-full bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] px-2.5 text-[11px] font-semibold text-accent">
        {unlimitedLabel}
      </span>
    );
  }
  return <span className="tabular-nums">{stock}</span>;
}