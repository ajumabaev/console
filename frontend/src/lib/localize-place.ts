import type { Locale } from "@/types/landing";

/** Common place names stored in English — map for RU/UZ UI. */
const PLACE_LABELS: Record<string, Partial<Record<Locale, string>>> = {
  tashkent: { ru: "Ташкент", uz: "Toshkent" },
  toshkent: { ru: "Ташкент", uz: "Toshkent" },
  samarkand: { ru: "Самарканд", uz: "Samarqand" },
  samarqand: { ru: "Самарканд", uz: "Samarqand" },
  bukhara: { ru: "Бухара", uz: "Buxoro" },
  buxoro: { ru: "Бухара", uz: "Buxoro" },
  andijan: { ru: "Андижан", uz: "Andijon" },
  andijon: { ru: "Андижан", uz: "Andijon" },
  namangan: { ru: "Наманган", uz: "Namangan" },
  fergana: { ru: "Фергана", uz: "Farg‘ona" },
  fargona: { ru: "Фергана", uz: "Farg‘ona" },
  nukus: { ru: "Нукус", uz: "Nukus" },
  urgench: { ru: "Ургенч", uz: "Urganch" },
  karshi: { ru: "Карши", uz: "Qarshi" },
  qarshi: { ru: "Карши", uz: "Qarshi" },
  termez: { ru: "Термез", uz: "Termiz" },
  termiz: { ru: "Термез", uz: "Termiz" },
  jizzakh: { ru: "Джизак", uz: "Jizzax" },
  jizzax: { ru: "Джизак", uz: "Jizzax" },
  navoi: { ru: "Навои", uz: "Navoiy" },
  navoiy: { ru: "Навои", uz: "Navoiy" },
  gulistan: { ru: "Гулистан", uz: "Guliston" },
  guliston: { ru: "Гулистан", uz: "Guliston" },
};

const ISO_COUNTRY: Record<string, Partial<Record<Locale, string>>> = {
  uz: { en: "Uzbekistan", ru: "Узбекистан", uz: "Oʻzbekiston" },
  ru: { en: "Russia", ru: "Россия", uz: "Rossiya" },
  kz: { en: "Kazakhstan", ru: "Казахстан", uz: "Qozogʻiston" },
  us: { en: "United States", ru: "США", uz: "AQSh" },
  gb: { en: "United Kingdom", ru: "Великобритания", uz: "Buyuk Britaniya" },
  de: { en: "Germany", ru: "Германия", uz: "Germaniya" },
  tr: { en: "Türkiye", ru: "Турция", uz: "Turkiya" },
  ae: { en: "United Arab Emirates", ru: "ОАЭ", uz: "BAA" },
};

function placeKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[‘’'`]/g, "")
    .replace(/\s+/g, " ");
}

function localizeCountryToken(token: string, locale: Locale): string {
  const trimmed = token.trim();
  if (trimmed.length === 2 && /^[A-Za-z]{2}$/.test(trimmed)) {
    const iso = trimmed.toUpperCase();
    const label = ISO_COUNTRY[iso.toLowerCase()]?.[locale];
    if (label) return label;
    return iso;
  }
  if (trimmed.length === 2 && trimmed.toUpperCase() === trimmed) {
    const label = ISO_COUNTRY[trimmed.toLowerCase()]?.[locale];
    if (label) return label;
  }
  return localizeSinglePlace(trimmed, locale);
}

function localizeSinglePlace(raw: string, locale: Locale): string {
  if (!raw) return "";
  if (locale === "en") return raw;
  const mapped = PLACE_LABELS[placeKey(raw)]?.[locale];
  return mapped || raw;
}

function localizeSegment(segment: string, locale: Locale): string {
  const parts = segment.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) {
    const only = parts[0]!;
    if (/^[A-Za-z]{2}$/.test(only)) return localizeCountryToken(only, locale);
    return localizeSinglePlace(only, locale);
  }
  const country = parts[parts.length - 1]!;
  const head = parts.slice(0, -1).map((p) => localizeSinglePlace(p, locale));
  return [...head, localizeCountryToken(country, locale)].join(", ");
}

/** Localize a stored place/city label when a known mapping exists. */
export function localizePlace(
  value: string | null | undefined,
  locale: Locale,
): string {
  const raw = (value || "").trim();
  if (!raw) return "";
  if (/,/.test(raw)) return localizeSegment(raw, locale);
  if (/^[A-Za-z]{2}$/.test(raw)) return localizeCountryToken(raw, locale);
  return localizeSinglePlace(raw, locale);
}