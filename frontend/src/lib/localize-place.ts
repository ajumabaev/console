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

function placeKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[‘’'`]/g, "")
    .replace(/\s+/g, " ");
}

/** Localize a stored place/city label when a known mapping exists. */
export function localizePlace(
  value: string | null | undefined,
  locale: Locale,
): string {
  const raw = (value || "").trim();
  if (!raw) return "";
  if (locale === "en") return raw;
  const mapped = PLACE_LABELS[placeKey(raw)]?.[locale];
  return mapped || raw;
}
