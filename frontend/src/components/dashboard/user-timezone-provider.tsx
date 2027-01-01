"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { clientTimezone, isPlaceholderTimezone } from "@/lib/preferences";
import { registerReportingTimezoneProvider } from "@/lib/reporting-timezone";

const UserTimezoneContext = createContext<string>("UTC");

function usableTimezone(name: string): string {
  const zone = name.trim();
  if (!zone || isPlaceholderTimezone(zone)) return "";
  try {
    Intl.DateTimeFormat("en-US", { timeZone: zone }).format(new Date());
    return zone;
  } catch {
    return "";
  }
}

export function UserTimezoneProvider({
  profileTimezone,
  children,
}: {
  profileTimezone?: string | null;
  children: ReactNode;
}) {
  const [deviceTz, setDeviceTz] = useState("");
  useEffect(() => {
    setDeviceTz(clientTimezone().trim());
  }, []);
  const profile = (profileTimezone || "").trim();
  const chosen = isPlaceholderTimezone(profile) ? "" : profile;
  const effectiveTz = usableTimezone(chosen) || usableTimezone(deviceTz) || "UTC";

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