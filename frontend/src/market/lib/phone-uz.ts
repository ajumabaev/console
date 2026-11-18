const UZ_PREFIX = "998";
const LOCAL_LENGTH = 9;

export function parseUzLocal(value: string) {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith(UZ_PREFIX) && (value.includes("+") || digits.length > LOCAL_LENGTH)) {
    digits = digits.slice(UZ_PREFIX.length);
  }
  return digits.slice(0, LOCAL_LENGTH);
}

export function formatUzLocal(value: string) {
  const digits = parseUzLocal(value);
  const parts = [digits.slice(0, 2), digits.slice(2, 5), digits.slice(5, 7), digits.slice(7, 9)].filter(Boolean);
  return parts.join(" ");
}

export function formatUzPhone(value: string) {
  const local = parseUzLocal(value);
  if (!local) return "";
  return `+${UZ_PREFIX} ${formatUzLocal(local)}`.trim();
}

export function isCompleteUzPhone(value: string) {
  return parseUzLocal(value).length === LOCAL_LENGTH;
}
