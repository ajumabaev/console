/** Formats integer UZS string like "99000" → "99 000". */
export function formatUzs(amount: string): string {
  const digits = amount.replace(/\D/g, "");
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** Table / detail cells — empty string or null → em dash. */
export function formatEmptyCell(value: string | null | undefined): string {
  const bare = (value ?? "").trim();
  return bare || "—";
}

/** Order / invoice public ref: `12394930-0015` (strips leading `#` / `№`). */
export function formatOrderRef(number: string | null | undefined): string {
  const bare = (number ?? "").trim().replace(/^[#№]+/u, "");
  return bare || "—";
}

/** Node and browsers disagree on narrow no-break spaces inside locale dates. */
function tidyLocaleText(value: string): string {
  return value.replace(/[\u202f\u00a0]/g, " ");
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
  opts.timeZone = options?.timeZone?.trim() || "UTC";
  try {
    return tidyLocaleText(date.toLocaleDateString(localeTag(locale), opts));
  } catch {
    try {
      opts.timeZone = "UTC";
      return tidyLocaleText(date.toLocaleDateString(localeTag(locale), opts));
    } catch {
      return "";
    }
  }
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
  opts.timeZone = options?.timeZone?.trim() || "UTC";
  try {
    return tidyLocaleText(date.toLocaleString(localeTag(locale), opts));
  } catch {
    opts.timeZone = "UTC";
    return tidyLocaleText(date.toLocaleString(localeTag(locale), opts));
  }
}

/** Compact timeline stamp: `17 нояб., 14:32` (no year). */
export function formatTimelineDateTime(
  iso: string | null | undefined,
  locale: string,
  options?: FormatDateOptions,
): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const opts: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  };
  opts.timeZone = options?.timeZone?.trim() || "UTC";
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat(localeTag(locale), opts).formatToParts(date);
  } catch {
    opts.timeZone = "UTC";
    parts = new Intl.DateTimeFormat(localeTag(locale), opts).formatToParts(date);
  }
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = (parts.find((p) => p.type === "month")?.value ?? "").replace(
    /\.$/,
    "",
  );
  const hour = parts.find((p) => p.type === "hour")?.value ?? "";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "";
  if (!day || !month || !hour || !minute) {
    return tidyLocaleText(date.toLocaleString(localeTag(locale), opts));
  }
  return `${day} ${month}., ${hour}:${minute}`;
}

function parseChartDate(raw: string): Date | null {
  const text = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(text)) return null;
  const date = new Date(text.length === 10 ? `${text}T12:00:00` : text);
  return Number.isNaN(date.getTime()) ? null : date;
}

export type ChartAxisGranularity = "day" | "month" | "year";

/** Pick how dense X labels should be from the label span. */
export function chartAxisGranularity(
  labels: readonly string[],
): ChartAxisGranularity {
  const dates = labels
    .map(parseChartDate)
    .filter((d): d is Date => d != null);
  if (dates.length < 2) return "day";
  const min = dates[0]!.getTime();
  const max = dates[dates.length - 1]!.getTime();
  const days = Math.max(1, Math.round((max - min) / 86_400_000) + 1);
  if (days > 730) return "year";
  if (days > 45) return "month";
  return "day";
}

/**
 * Compact chart axis label from ISO date.
 * Granularity adapts: day → `17 нояб.`, month → `нояб. 2026`, year → `2026`.
 */
export function formatChartAxisLabel(
  raw: string | null | undefined,
  locale: string,
  granularity: ChartAxisGranularity = "day",
): string {
  const text = (raw || "").trim();
  if (!text) return "";
  const date = parseChartDate(text);
  if (!date) return text;
  const tag = localeTag(locale);

  if (granularity === "year") {
    return date.toLocaleDateString(tag, { year: "numeric" });
  }

  if (granularity === "month") {
    const parts = new Intl.DateTimeFormat(tag, {
      month: "short",
      year: "numeric",
    }).formatToParts(date);
    const month = (parts.find((p) => p.type === "month")?.value ?? "").replace(
      /\.$/,
      "",
    );
    const year = parts.find((p) => p.type === "year")?.value ?? "";
    if (!month || !year) {
      return date.toLocaleDateString(tag, { month: "short", year: "numeric" });
    }
    return `${month}. ${year}`;
  }

  const parts = new Intl.DateTimeFormat(tag, {
    month: "short",
    day: "numeric",
  }).formatToParts(date);
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = (parts.find((p) => p.type === "month")?.value ?? "").replace(
    /\.$/,
    "",
  );
  if (!day || !month) {
    return date.toLocaleDateString(tag, {
      month: "short",
      day: "numeric",
    });
  }
  return `${day} ${month}.`;
}

/**
 * Choose up to `maxTicks` indices evenly along the series (first…last).
 * Positions stay uniform in plot space — never bucket-by-month (that left
 * uneven gaps and duplicate month labels).
 */
export function pickChartAxisTickIndices(
  labels: readonly string[],
  maxTicks = 7,
): number[] {
  const n = labels.length;
  if (n <= 0) return [];
  if (n <= maxTicks) return Array.from({ length: n }, (_, i) => i);
  return evenlyPickIndices(n, maxTicks);
}

/**
 * Format X ticks for the chosen indices. Starts at span granularity; if two
 * ticks would share the same text (e.g. two “нояб. 2026”), steps down to a
 * finer format so labels stay unique.
 */
export function formatChartAxisTicks(
  labels: readonly string[],
  indices: readonly number[],
  locale: string,
): Array<{ index: number; label: string; raw: string }> {
  const granularity = chartAxisGranularity(labels);
  const attempt = (g: ChartAxisGranularity) =>
    indices.map((index) => ({
      index,
      label: formatChartAxisLabel(labels[index] ?? "", locale, g),
      raw: labels[index] ?? "",
    }));

  let ticks = attempt(granularity);
  const uniqueCount = () => new Set(ticks.map((t) => t.label).filter(Boolean)).size;
  if (uniqueCount() < ticks.length && granularity === "year") {
    ticks = attempt("month");
  }
  if (uniqueCount() < ticks.length && granularity !== "day") {
    ticks = attempt("day");
  }
  return ticks;
}

/** Evenly spaced indices in `0 … n-1`, always including endpoints. */
function evenlyPickIndices(n: number, maxTicks: number): number[] {
  if (n <= 0) return [];
  if (n <= maxTicks) return Array.from({ length: n }, (_, i) => i);
  const out: number[] = [];
  const last = n - 1;
  for (let t = 0; t < maxTicks; t += 1) {
    const i = Math.round((t / (maxTicks - 1)) * last);
    if (out[out.length - 1] !== i) out.push(i);
  }
  return out;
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
