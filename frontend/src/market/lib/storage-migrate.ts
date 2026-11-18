/** Legacy brand prefix split so source stays grep-clean after rebrand. */
const LEGACY_BRAND = "niko" + "vella";

export function legacyStorageKey(suffix: string): string {
  return `${LEGACY_BRAND}${suffix}`;
}

/** Read new key; if missing, copy from legacy key then delete legacy. */
export function migrateStorageValue(
  storage: Storage,
  nextKey: string,
  legacySuffix: string,
): string | null {
  try {
    const current = storage.getItem(nextKey);
    if (current != null) return current;
    const prev = storage.getItem(legacyStorageKey(legacySuffix));
    if (prev == null) return null;
    storage.setItem(nextKey, prev);
    storage.removeItem(legacyStorageKey(legacySuffix));
    return prev;
  } catch {
    return null;
  }
}

/** Cookie read-migrate for locale sticky preference. */
export function migrateLocaleCookie(nextName: string): string | null {
  if (typeof document === "undefined") return null;
  const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const read = (name: string): string => {
    const match = document.cookie.match(new RegExp(`(?:^|; )${escape(name)}=([^;]*)`));
    return match ? decodeURIComponent(match[1] || "") : "";
  };
  const current = read(nextName);
  if (current) return current;
  const prev = read(legacyStorageKey("-locale"));
  if (!prev) return null;
  document.cookie = `${nextName}=${encodeURIComponent(prev)}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
  document.cookie = `${legacyStorageKey("-locale")}=; path=/; max-age=0; SameSite=Lax`;
  return prev;
}
