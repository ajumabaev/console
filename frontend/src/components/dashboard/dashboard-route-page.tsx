"use client";

import { notFound, useParams } from "next/navigation";
import type { ReactNode } from "react";

import { isLocale } from "@/lib/locale";
import type { Locale } from "@/types/landing";

type DashboardRoutePageProps = {
  children: (locale: Locale) => ReactNode;
};

/** Sync client entry — avoids async RSC stall on dashboard soft-nav. */
export function DashboardRoutePage({ children }: DashboardRoutePageProps) {
  const params = useParams();
  const raw = params?.lang;
  if (typeof raw !== "string" || !isLocale(raw)) notFound();
  return <>{children(raw)}</>;
}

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