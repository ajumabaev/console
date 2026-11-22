"use client";

import { createContext, useContext, type ReactNode } from "react";

type DashboardIdentity = {
  isPlatformAdmin: boolean;
};

const DashboardIdentityContext = createContext<DashboardIdentity>({
  isPlatformAdmin: false,
});

export function DashboardIdentityProvider({
  isPlatformAdmin = false,
  children,
}: {
  isPlatformAdmin?: boolean;
  children: ReactNode;
}) {
  return (
    <DashboardIdentityContext.Provider
      value={{ isPlatformAdmin: Boolean(isPlatformAdmin) }}
    >
      {children}
    </DashboardIdentityContext.Provider>
  );
}

/** SSR-safe platform flag from dashboard layout (not sessionStorage). */
export function useIsPlatformAdmin(): boolean {
  return useContext(DashboardIdentityContext).isPlatformAdmin;
}