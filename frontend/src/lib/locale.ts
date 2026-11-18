import type { Locale } from "@/types/landing";

export const LOCALES: readonly Locale[] = ["en", "ru", "uz"] as const;

export const DEFAULT_LOCALE: Locale = "en";

export const LOCALE_COOKIE = "storebox-locale";

export function isLocale(value: string | null | undefined): value is Locale {
  return value === "en" || value === "ru" || value === "uz";
}

/** Maps browser / Accept-Language tags to supported locales. */
export function detectLocale(langs: string[]): Locale {
  for (const raw of langs) {
    const tag = raw.trim().toLowerCase();
    if (!tag) continue;
    if (tag === "en" || tag.startsWith("en-")) return "en";
    if (tag === "ru" || tag.startsWith("ru-")) return "ru";
    if (tag === "uz" || tag.startsWith("uz-")) return "uz";
  }
  return DEFAULT_LOCALE;
}

export function parseAcceptLanguage(header: string | null): Locale | null {
  if (!header) return null;

  const candidates = header
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const qParam = params.find((param) => param.trim().startsWith("q="));
      const quality = qParam ? Number.parseFloat(qParam.trim().slice(2)) : 1;
      return {
        tag: tag.trim().toLowerCase(),
        quality: Number.isNaN(quality) ? 0 : quality,
      };
    })
    .sort((a, b) => b.quality - a.quality);

  const matched = detectLocale(candidates.map((c) => c.tag));
  // detectLocale always returns a locale; treat empty header list as null
  if (candidates.length === 0) return null;
  return matched;
}

export function getLocaleFromPathname(pathname: string): Locale | null {
  const first = pathname.split("/")[1];
  return isLocale(first) ? first : null;
}

export function localizePath(path: string, locale: Locale): string {
  if (!path.startsWith("/")) return path;
  if (getLocaleFromPathname(path)) return path;
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/** Replace or add locale segment; keeps the rest of the path. */
export function swapLocaleInPath(pathname: string, next: Locale): string {
  const segments = pathname.split("/");
  if (segments.length > 1 && isLocale(segments[1])) {
    segments[1] = next;
    const joined = segments.join("/");
    return joined === "" ? `/${next}` : joined;
  }
  return localizePath(pathname || "/", next);
}

export function languageAlternates(path = "/"): Record<string, string> {
  const normalized = path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  return Object.fromEntries(
    LOCALES.map((locale) => [locale, `/${locale}${normalized}`]),
  );
}

/** Short codes (compact UI). */
export const LOCALE_LABELS: Record<Locale, string> = {
  en: "EN",
  ru: "RU",
  uz: "UZ",
};

/** Language names localized by the active UI locale. */
export const LOCALE_NAMES: Record<Locale, Record<Locale, string>> = {
  en: {
    en: "English",
    ru: "Russian",
    uz: "Uzbek",
  },
  ru: {
    en: "Английский",
    ru: "Русский",
    uz: "Узбекский",
  },
  uz: {
    en: "Inglizcha",
    ru: "Ruscha",
    uz: "Oʻzbekcha",
  },
};

export const LANGUAGE_ARIA: Record<Locale, string> = {
  en: "Language",
  ru: "Язык",
  uz: "Til",
};
