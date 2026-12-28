"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { OrdersListResponse } from "@/types/api";

type DashboardScreenshotSeed = {
  orders: OrdersListResponse | null;
};

const DashboardScreenshotContext = createContext<DashboardScreenshotSeed>({
  orders: null,
});

export function DashboardScreenshotProvider({
  orders,
  children,
}: {
  orders: OrdersListResponse | null;
  children: ReactNode;
}) {
  return (
    <DashboardScreenshotContext.Provider value={{ orders }}>
      {children}
    </DashboardScreenshotContext.Provider>
  );
}

/** SSR-safe list seed for `?screenshot=1` (avoids orders skeleton hydration mismatch). */
export function useDashboardScreenshotOrders(): OrdersListResponse | null {
  return useContext(DashboardScreenshotContext).orders;
}