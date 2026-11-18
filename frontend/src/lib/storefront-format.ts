import { storefrontCopy } from "@/content/storefront/messages";
import { formatLocaleDateTime, formatUzs } from "@/lib/format";
import type { OrderStatus } from "@/types/api";

export function formatStorePrice(amount: string, currency: string): string {
  // API money is Decimal string (`"890000.00"`); formatUzs expects integer digits.
  const intPart = amount.trim().split(".")[0] || "0";
  const formatted = formatUzs(intPart);
  if (!currency) return formatted;
  return `${formatted} ${currency}`;
}

export function orderStatusLabel(status: OrderStatus): string {
  return storefrontCopy.orders.status[status] ?? status;
}

export function formatStoreDate(iso: string): string {
  return formatLocaleDateTime(iso, "en") || iso;
}

export function productLetter(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  return trimmed.charAt(0).toUpperCase();
}
