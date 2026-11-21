import {
  BarChart3,
  Bell,
  ChevronDown,
  LayoutDashboard,
  LayoutGrid,
  Package,
  Settings,
  ShoppingBag,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { cn } from "@/lib/cn";
import type { LandingContent } from "@/types/landing";

type DashboardMockProps = {
  mock: LandingContent["howItWorks"]["dashboardMock"];
};

const SIDEBAR_ICONS: LucideIcon[] = [
  LayoutDashboard,
  ShoppingBag,
  Package,
  LayoutGrid,
  Users,
  BarChart3,
  Settings,
];

const toneDot: Record<"accent" | "muted" | "success", string> = {
  accent: "bg-accent",
  muted: "bg-muted/45",
  success: "bg-success",
};

export function DashboardMock({ mock }: DashboardMockProps) {
  const kpis = [
    {
      label: mock.ordersLabel,
      value: mock.ordersValue,
      delta: mock.ordersDelta,
    },
    {
      label: mock.salesLabel,
      value: mock.salesValue,
      delta: mock.salesDelta,
    },
    {
      label: mock.customersLabel,
      value: mock.customersValue,
      delta: mock.customersDelta,
    },
  ];

  return (
    <div className="aspect-[4/3] min-h-[220px] w-full min-w-0 overflow-hidden rounded-2xl bg-surface ring-1 ring-border sm:aspect-[16/9] sm:min-h-[300px] lg:min-h-0">
      <div className="flex h-full min-h-0">
        <aside className="hidden w-[168px] shrink-0 border-r border-border/60 bg-inset p-3.5 lg:block">
          <div className="mb-4 flex items-center gap-2 px-2.5 py-2">
            <span className="inline-flex text-ink">
              <LogoMark size={20} />
            </span>
            <span className="font-display text-sm font-bold tracking-tight text-ink">
              StoreBox
            </span>
          </div>

          <ul className="space-y-1">
            {mock.sidebar.map((item, index) => {
              const Icon = SIDEBAR_ICONS[index] ?? LayoutDashboard;
              const active = index === 0;
              return (
                <li key={item.label}>
                  <span
                    className={cn(
                      "flex items-center gap-2 rounded-full px-2.5 py-2 text-xs font-medium",
                      active ? "bg-accent text-on-accent" : "text-muted",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {item.badge ? (
                      <span
                        className={cn(
                          "inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-semibold tabular-nums",
                          active
                            ? "bg-on-accent/20 text-on-accent"
                            : "bg-accent text-on-accent",
                        )}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 bg-surface p-3 sm:gap-3.5 sm:p-4">
          <div className="flex shrink-0 items-center justify-between gap-3">
            <h3 className="font-display text-base font-bold tracking-tight text-ink sm:text-lg">
              {mock.pageTitle}
            </h3>
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1 rounded-full bg-inset px-3 py-1.5 text-[11px] font-medium text-muted sm:inline-flex">
                {mock.periodLabel}
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />
              </span>
              <span className="relative inline-flex h-8 w-8 items-center justify-center rounded-full bg-inset text-ink">
                <Bell className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-red-500" />
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-on-accent">
                M
              </span>
            </div>
          </div>

          <div className="flex gap-2 sm:gap-3">
            {kpis.map((kpi) => (
              <div
                key={kpi.label}
                className="flex min-w-0 flex-1 flex-col rounded-2xl bg-inset p-3 sm:p-3.5"
              >
                <p className="truncate text-[10px] font-medium text-muted sm:text-[11px]">
                  {kpi.label}
                </p>
                <p className="mt-1 truncate text-base font-bold tabular-nums tracking-tight text-ink sm:text-lg">
                  {kpi.value}
                </p>
                <p className="mt-0.5 text-[11px] font-semibold tabular-nums text-success">
                  {kpi.delta}
                </p>
              </div>
            ))}
          </div>

          <div className="flex min-h-0 flex-1 gap-2 sm:gap-3">
            <div className="flex min-h-0 min-w-0 flex-1 flex-col rounded-2xl bg-inset p-3 sm:p-3.5">
              <p className="mb-2 shrink-0 text-xs font-semibold text-ink">
                {mock.chartTitle}
              </p>
              <div className="flex min-h-0 flex-1 items-end">
                <svg
                  viewBox="0 0 280 90"
                  className="h-full max-h-[140px] w-full"
                  role="img"
                  aria-label={mock.chartTitle}
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient id="sbSalesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563EB" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M0 68 C35 62, 55 48, 85 52 S125 28, 155 34 S205 58, 235 42 S265 28, 280 32"
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="2.25"
                    strokeLinecap="round"
                  />
                  <path
                    d="M0 68 C35 62, 55 48, 85 52 S125 28, 155 34 S205 58, 235 42 S265 28, 280 32 L280 90 L0 90 Z"
                    fill="url(#sbSalesFill)"
                  />
                </svg>
              </div>
            </div>

            <div className="@container/pie flex min-h-0 min-w-0 flex-1 flex-col rounded-2xl bg-inset p-3 sm:p-3.5">
              <p className="mb-2 shrink-0 text-xs font-semibold text-ink">
                {mock.statusTitle}
              </p>
              {/* Short card (mobile): pie left. Tall enough: pie on top. */}
              <div
                className={cn(
                  "flex min-h-0 flex-1 flex-row items-center gap-3",
                  "@[min-height:11rem]/pie:flex-col @[min-height:11rem]/pie:items-center @[min-height:11rem]/pie:justify-center",
                )}
              >
                <svg
                  viewBox="0 0 72 72"
                  className="h-14 w-14 shrink-0 sm:h-[4.5rem] sm:w-[4.5rem] @[min-height:11rem]/pie:mx-auto @[min-height:11rem]/pie:h-16 @[min-height:11rem]/pie:w-16"
                  role="img"
                  aria-label={mock.statusTitle}
                >
                  <circle
                    cx="36"
                    cy="36"
                    r="26"
                    fill="none"
                    className="stroke-border"
                    strokeWidth="8"
                  />
                  <circle
                    cx="36"
                    cy="36"
                    r="26"
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="8"
                    strokeDasharray="142 163"
                    strokeDashoffset="20"
                    strokeLinecap="round"
                    transform="rotate(-90 36 36)"
                  />
                  <circle
                    cx="36"
                    cy="36"
                    r="26"
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="8"
                    strokeDasharray="18 163"
                    strokeDashoffset="-125"
                    strokeLinecap="round"
                    transform="rotate(-90 36 36)"
                  />
                </svg>

                <ul className="min-w-0 flex-1 space-y-1.5 @[min-height:11rem]/pie:w-full @[min-height:11rem]/pie:space-y-2">
                  {mock.status.map((row) => (
                    <li
                      key={row.label}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="flex min-w-0 items-center gap-1.5 text-muted">
                        <span
                          className={cn(
                            "h-1.5 w-1.5 shrink-0 rounded-full",
                            toneDot[row.tone],
                          )}
                        />
                        <span className="truncate">{row.label}</span>
                      </span>
                      <span className="font-semibold tabular-nums text-ink">
                        {row.value}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
