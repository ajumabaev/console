"use client";

import { useEffect } from "react";

import type { Locale } from "@/types/landing";

type SetHtmlLangProps = {
  locale: Locale;
};

/** Keeps <html lang> in sync with the URL locale segment. */
export function SetHtmlLang({ locale }: SetHtmlLangProps) {
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return null;
}
