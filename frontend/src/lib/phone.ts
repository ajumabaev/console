/** Fixed Uzbekistan country code shown next to the phone input. */
export const UZ_PHONE_PREFIX = "+998";

/** Digits after +998 for mobile numbers: XX XXX XX XX */
export const UZ_LOCAL_DIGITS = 9;

/** Keep only local UZ digits (strip 998 if pasted), max 9. */
export function extractUzLocalDigits(value: string): string {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("998")) digits = digits.slice(3);
  return digits.slice(0, UZ_LOCAL_DIGITS);
}

/** Format local digits as `88 397 99 00`. */
export function formatUzLocalPhone(value: string): string {
  const d = extractUzLocalDigits(value);
  const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(
    (part) => part.length > 0,
  );
  return parts.join(" ");
}

/** Shown on cards: `+998 87 ••• •• 48`. Other countries keep the code and the last two digits. */
export function maskPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("998") && digits.length >= 12) {
    const local = digits.slice(3, 12);
    return `+998 ${local.slice(0, 2)} ••• •• ${local.slice(7)}`;
  }
  if (digits.length >= 6) {
    const head = digits.slice(0, Math.min(3, digits.length - 4));
    return `+${head} ••• ${digits.slice(-2)}`;
  }
  return value.trim();
}

/** Full E.164-style number: `+998XXXXXXXXX`. */
export function toE164Uz(value: string): string {
  return `${UZ_PHONE_PREFIX}${extractUzLocalDigits(value)}`;
}

export function isValidUzPhone(value: string): boolean {
  return extractUzLocalDigits(value).length === UZ_LOCAL_DIGITS;
}

/** @deprecated use isValidUzPhone / toE164Uz */
export function normalizePhone(value: string): string {
  const local = extractUzLocalDigits(value);
  return local ? toE164Uz(local) : "";
}

/** @deprecated use isValidUzPhone */
export function isValidPhone(value: string): boolean {
  return isValidUzPhone(value);
}
