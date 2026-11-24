import { DashboardPageSkeleton, TableRowsSkeleton } from "@/components/ui/skeleton";
import { getLocaleFromPathname } from "@/lib/locale";

const TABLE_ROUTES = new Set([
  "orders",
  "products",
  "categories",
  "customers",
  "bots",
  "stores",
]);

function bareDashboardPath(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);
  const locale = getLocaleFromPathname(pathname);
  if (locale && segments[0] === locale && segments[1] === "dashboard") {
    return segments[2] ?? "";
  }
  return "";
}

/** Route-shaped placeholder while segment children are not ready. */
export function DashboardRouteSkeleton({
  pathname,
  label = "Loading page",
}: {
  pathname: string;
  label?: string;
}) {
  const root = bareDashboardPath(pathname || "/");
  if (TABLE_ROUTES.has(root)) {
    return <TableRowsSkeleton label={label} />;
  }
  return <DashboardPageSkeleton label={label} />;
}