import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Bot,
  LayoutDashboard,
  LayoutGrid,
  Package,
  Settings,
  ShoppingBag,
  Store,
  Users,
} from "lucide-react";

import type { DashboardNavKey } from "@/content/dashboard/messages";

export const DASHBOARD_NAV_ICONS: Record<DashboardNavKey, LucideIcon> = {
  home: LayoutDashboard,
  orders: ShoppingBag,
  products: Package,
  categories: LayoutGrid,
  customers: Users,
  analytics: BarChart3,
  bot: Bot,
  stores: Store,
  bots: Bot,
  settings: Settings,
};