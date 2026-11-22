/** Matches dashboard create/edit unlimited toggle (`999_999`). */
export const UNLIMITED_STOCK_SENTINEL = 999_999;

/** Legacy / rounded unlimited values still in DB. */
export const UNLIMITED_STOCK_THRESHOLD = 99_999;

export function isUnlimitedProductStock(stock: number): boolean {
  if (!Number.isFinite(stock)) return false;
  return stock >= UNLIMITED_STOCK_THRESHOLD;
}

export function formatProductStock(
  stock: number,
  unlimitedLabel: string,
): string {
  return isUnlimitedProductStock(stock) ? unlimitedLabel : String(stock);
}