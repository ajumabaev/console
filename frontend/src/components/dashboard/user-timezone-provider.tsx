"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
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
  const [deviceTz, setDeviceTz] = useState("");
  useEffect(() => {
    setDeviceTz(clientTimezone().trim());
  }, []);
  const profile = (profileTimezone || "").trim();
  const effectiveTz = profile || deviceTz || "UTC";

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