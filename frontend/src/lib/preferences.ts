/** Device timezone helpers (NikoVella-style). */

const PLACEHOLDER_TIMEZONES = new Set([
  "",
  "UTC",
  "Etc/UTC",
  "GMT",
  "Etc/GMT",
  "Etc/GMT0",
  "Etc/GMT+0",
  "Etc/GMT-0",
  "Zulu",
  "UCT",
  "Universal",
  "Greenwich",
]);

export function isPlaceholderTimezone(name?: string | null): boolean {
  const tz = (name || "").trim();
  if (!tz) return true;
  if (PLACEHOLDER_TIMEZONES.has(tz)) return true;
  return tz.startsWith("Etc/GMT");
}

/** Browser IANA timezone (empty if unavailable). */
export function clientTimezone(): string {
  if (typeof Intl === "undefined") return "";
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
}
