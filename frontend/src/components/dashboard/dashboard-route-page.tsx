"use client";

import { notFound, useParams } from "next/navigation";

import { isLocale } from "@/lib/locale";
import type { Locale } from "@/types/landing";

export function useDashboardLocale(): Locale {
  const params = useParams();
  const raw = params?.lang;
  if (typeof raw !== "string" || !isLocale(raw)) notFound();
  return raw;
}

export function useDashboardIdParam(param = "id"): number {
  const params = useParams();
  const raw = params?.[param];
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) notFound();
  return id;
}