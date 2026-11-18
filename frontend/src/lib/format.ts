/** Formats integer UZS string like "99000" → "99 000". */
export function formatUzs(amount: string): string {
  const digits = amount.replace(/\D/g, "");
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** Locale tag for `toLocaleDateString` / `toLocaleString`. */
export function localeTag(locale: string): string {
  if (locale === "ru") return "ru-RU";
  if (locale === "uz") return "uz-UZ";
  return "en-US";
}

type FormatDateOptions = {
  /** IANA timezone; DB stores UTC, UI renders in user zone. */
  timeZone?: string | null;
};

/** Format ISO date/datetime with `toLocaleDateString` (optional user TZ). */
export function formatLocaleDate(
  iso: string | null | undefined,
  locale: string,
  options?: FormatDateOptions,
): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const opts: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "short",
    day: "numeric",
  };
  const tz = options?.timeZone?.trim();
  if (tz) opts.timeZone = tz;
  return date.toLocaleDateString(localeTag(locale), opts);
}

/** Absolute time for notification rows (optional user TZ). */
export function formatLocaleDateTime(
  iso: string | null | undefined,
  locale: string,
  options?: FormatDateOptions,
): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const opts: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  };
  const tz = options?.timeZone?.trim();
  if (tz) opts.timeZone = tz;
  return date.toLocaleString(localeTag(locale), opts);
}

/** Replace `{date}` in copy templates. */
export function fillDateTemplate(template: string, date: string): string {
  return template.replace(/\{date\}/g, date);
}

/** Parse API percent strings that may already include `%` / `+` / comma. */
export function parsePercentNumber(
  raw: string | number | null | undefined,
): number | null {
  if (raw == null || raw === "") return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  const cleaned = raw
    .trim()
    .replace(/\s/g, "")
    .replace(/%/g, "")
    .replace(",", ".");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function formatPercentDigits(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return String(Math.round(n * 10) / 10);
}

/**
 * Signed KPI delta (`+12%` / `-3%`). Zero stays `0%` for callers that need it;
 * `MetricDelta` hides zero so flat periods don’t show a fake +/− chip.
 */
export function formatDeltaPercent(
  raw: string | number | null | undefined,
): string | null {
  const n = parsePercentNumber(raw);
  if (n == null) return null;
  if (n === 0) return "0%";
  const sign = n > 0 ? "+" : "";
  return `${sign}${formatPercentDigits(n)}%`;
}

/** Tone for signed deltas: + green, − red, 0 muted. */
export function deltaToneClass(delta: string | null | undefined): string {
  const n = parsePercentNumber(delta);
  if (n == null || n === 0) return "text-muted";
  if (n < 0) return "text-danger";
  return "text-success";
}

/** Absolute percent label (`5.8%`). Safe if input already has `%`. */
export function formatPercentLabel(
  raw: string | number | null | undefined,
  fallback = "0%",
): string {
  const n = parsePercentNumber(raw);
  if (n == null) return fallback;
  return `${formatPercentDigits(n)}%`;
}

/** Signed percent for growth chips (`+16%` / `0%`). Never doubles `%`. */
export function formatSignedPercentLabel(
  raw: string | number | null | undefined,
  fallback = "0%",
): string {
  const n = parsePercentNumber(raw);
  if (n == null) return fallback;
  if (n === 0) return "0%";
  const sign = n > 0 ? "+" : "";
  return `${sign}${formatPercentDigits(n)}%`;
}
