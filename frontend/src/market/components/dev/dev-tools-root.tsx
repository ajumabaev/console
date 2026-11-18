"use client";

import type { ReactNode } from "react";

import { DevToolsProvider } from "@/market/components/dev/dev-tools-context";
import { DevToolsPanel } from "@/market/components/dev/dev-tools-panel";

const IS_DEV = process.env.NODE_ENV === "development";

/** Development-only toolbar host. No-op in production. */
export function DevToolsRoot({ children }: { children: ReactNode }) {
  if (!IS_DEV) return <>{children}</>;

  return (
    <DevToolsProvider>
      {children}
      <DevToolsPanel />
    </DevToolsProvider>
  );
}
