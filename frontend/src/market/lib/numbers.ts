/** Fixed number formatting across locales: space thousands, dot decimal (`1 000.05`). */
export const NUMBER_LOCALE = "en-US";

export function stripGrouping(value: string): string {
  return value.replace(/[\s,]/g, "");
}

export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  if (!Number.isFinite(value)) return "0";
  return new Intl.NumberFormat(NUMBER_LOCALE, options).format(value).replace(/,/g, " ");
}

export function formatDecimal(value: number, maximumFractionDigits = 2): string {
  return formatNumber(value, {
    minimumFractionDigits: 0,
    maximumFractionDigits,
  });
}

export function formatInteger(value: number): string {
  return formatNumber(Math.round(value), { maximumFractionDigits: 0 });
}
