"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";

import { clientTimezone } from "@/lib/preferences";
import { registerReportingTimezoneProvider } from "@/lib/reporting-timezone";

const UserTimezoneContext = createContext<string>("UTC");

export function UserTimezoneProvider({
  profileTimezone,
  children,
}: {
  profileTimezone?: string | null;
  children: ReactNode;
}) {
  const effectiveTz = useMemo(() => {
    const profile = (profileTimezone || "").trim();
    if (profile) return profile;
    const device = clientTimezone().trim();
    return device || "UTC";
  }, [profileTimezone]);

  if (typeof window !== "undefined") {
    registerReportingTimezoneProvider(() => effectiveTz);
  }

  useEffect(() => {
    registerReportingTimezoneProvider(() => effectiveTz);
    return () => registerReportingTimezoneProvider(null);
  }, [effectiveTz]);

  return (
    <UserTimezoneContext.Provider value={effectiveTz}>
      {children}
    </UserTimezoneContext.Provider>
  );
}

export function useUserTimezone(): string {
  return useContext(UserTimezoneContext);
}