"use client";

import { usePathname } from "next/navigation";

import { DashboardRouteSkeleton } from "@/components/dashboard/dashboard-route-skeleton";

/** Soft-nav fallback while the next dashboard page chunk mounts. */
export function DashboardSegmentLoading() {
  const pathname = usePathname();
  return <DashboardRouteSkeleton pathname={pathname || "/"} />;
}