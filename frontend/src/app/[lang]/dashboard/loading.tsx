import { DashboardPageSkeleton } from "@/components/ui/skeleton";

/** Soft-nav: skeleton in main — never blank while RSC chunk loads. */
export default function DashboardLoading() {
  return <DashboardPageSkeleton label="Loading page" />;
}