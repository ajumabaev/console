"use client";

import { BadgeCheck, Calendar, Check, CheckCircle2, ClipboardList, Clock3, Coins, Crown, ExternalLink, Gift, ShoppingBag, Sparkles, Star, Users, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { startTransition, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { BotSettingsPanel } from "@/components/dashboard/bot-settings-panel";
import { ConfirmModal } from "@/components/dashboard/confirm-modal";
import { CustomerEditView } from "@/components/dashboard/customer-edit-view";
import { OrderDetailView } from "@/components/dashboard/order-detail-view";
import {
  DashboardToolbar,
  DashboardToolbarSearch,
} from "@/components/dashboard/dashboard-toolbar";
import { FilterMenu } from "@/components/dashboard/filter-menu";
import {
  MobileTableCard,
  MobileTableCardList,
  MobileTableDetailRow,
} from "@/components/dashboard/mobile-table-cards";
import { ProfileAvatar } from "@/components/dashboard/profile-avatar";
import { QueryError } from "@/components/dashboard/query-error";
import { TableEmptyState } from "@/components/dashboard/table-empty-state";
import { TrendChart } from "@/components/dashboard/trend-chart";
import { TablePagination } from "@/components/dashboard/table-pagination";
import { Button } from "@/components/ui/button";
import { TableRowsSkeleton } from "@/components/ui/skeleton";
import { readOpsProject, readSavedProject } from "@/components/ops/ops-shell";
import { showToast } from "@/components/toast/toast-provider";
import { LocalizedLink, useLocalizedRouter } from "@/components/ui/localized-link";
import { getCustomerEditCopy } from "@/content/dashboard/customer-edit";
import { getFilterCopy } from "@/content/dashboard/filters";
import { getOrderDetailCopy } from "@/content/dashboard/order-detail";
import { getOpsCopy, type OpsCopy } from "@/content/ops";
import { cn } from "@/lib/cn";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { useOpsFallbackRefreshMs } from "@/lib/hooks/use-ops-events";
import { formatOrderRef, formatUzs, localeTag } from "@/lib/format";
import { DEFAULT_LOCALE, getLocaleFromPathname } from "@/lib/locale";
import { formatShowingLabel } from "@/lib/pagination";
import { PERIOD_ORDER, periodMaxDays, type PeriodKey, withinPeriodInTimezone } from "@/lib/table-filters";
import {
  fetchOpsCustomer,
  fetchOpsCustomers,
  fetchOpsOrder,
  fetchOpsOrders,
  fetchOpsStats,
  postOpsOrderAction,
} from "@/lib/ops-api";
import type {
  CustomerDetail,
  BotResponse,
  MeShellResponse,
  OrderDetail,
  OrderListItem,
  OrderStatus,
  OrderStatusEvent,
} from "@/types/api";
import type { OpsAction, OpsCustomer, OpsOrder, OpsProject } from "@/types/ops";
import { ApiError, apiFetch } from "@/lib/api-client";
import { fetchQueryCache, markQueryCacheStale, peekQueryCache } from "@/lib/query-cache";
import {
  OPS_CUSTOMERS_STALE_MS,
  OPS_ORDERS_STALE_MS,
  OPS_TABLE_PAGE_SIZE,
  opsCustomersKey,
  opsOrdersKey,
} from "@/lib/ops-live";

const LIST_LIMIT = 100;
const TABLE_PAGE_SIZE = OPS_TABLE_PAGE_SIZE;
const ORDER_STATUSES = [
  "pending_payment",
  "paid",
  "processing",
  "completed",
  "failed",
  "frozen",
  "cancelled",
] as const;

const CONSOLE_STATUS: Record<string, (typeof ORDER_STATUSES)[number]> = {
  quote: "pending_payment",
  pending_payment: "pending_payment",
  paid: "paid",
  fulfilling: "processing",
  swapping: "processing",
  sending: "processing",
  processing: "processing",
  completed: "completed",
  failed: "failed",
  frozen: "frozen",
  cancelled: "cancelled",
  expired: "cancelled",
};

function consoleStatus(status: string): string {
  return CONSOLE_STATUS[status] ?? "processing";
}

function useOpsLocale() {
  const pathname = usePathname() || "/";
  const locale = getLocaleFromPathname(pathname) ?? DEFAULT_LOCALE;
  return { pathname, locale, copy: getOpsCopy(locale) };
}

function useProject(): OpsProject | "all" | null {
  const pathname = usePathname() || "/";
  return readOpsProject(pathname);
}

function fiatWhole(amount: string | null | undefined): string {
  const whole = (amount ?? "0").trim().split(".")[0] ?? "0";
  const digits = whole.replace(/\D/g, "");
  return digits.replace(/^0+(?=\d)/, "") || "0";
}

export function formatMoney(amount: string, currency: string, locale: string): string {
  const grouped = formatUzs(amount.trim().split(".")[0] || "0");
  const code = currency.toUpperCase();
  const suffix = code === "UZS" ? (locale === "ru" ? "сум" : locale === "uz" ? "so'm" : "UZS") : currency;
  return `${grouped} ${suffix}`;
}

function unitsToMoney(units: bigint): string {
  const abs = units < 0n ? -units : units;
  const head = abs / 100n;
  const tail = (abs % 100n).toString().padStart(2, "0");
  return `${units < 0n ? "-" : ""}${head}.${tail}`;
}

function priceBeforeDiscount(order: OpsOrder): string {
  const before = moneyUnits(order.amount_fiat) + moneyUnits(order.discount_fiat);
  return before > 0n ? unitsToMoney(before) : order.amount_fiat;
}

function divideMoney(amount: string, quantity: string): string {
  const units = moneyUnits(amount);
  const [whole, frac = ""] = quantity.trim().split(".");
  const fraction = frac.replace(/\D/g, "");
  const qty = BigInt(`${whole.replace(/\D/g, "") || "0"}${fraction}` || "0");
  if (qty <= 0n) return amount;
  const cents = (units * 10n ** BigInt(fraction.length)) / qty;
  const head = cents / 100n;
  const tail = (cents % 100n).toString().padStart(2, "0");
  return tail === "00" ? `${head}` : `${head}.${tail}`;
}

function readPeriod(value: string | null): PeriodKey {
  return PERIOD_ORDER.includes(value as PeriodKey) ? (value as PeriodKey) : "all";
}

function useOpsTableQuery(allowedStatus: readonly string[]) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlQ = (searchParams.get("q") ?? "").trim();
  const [pendingQ, setPendingQ] = useState<string | null>(null);
  const q = pendingQ ?? urlQ;
  const urlPage = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const [pendingPage, setPendingPage] = useState<number | null>(null);
  const page = pendingPage ?? urlPage;
  const rawStatus = searchParams.get("status") ?? "all";
  const status = rawStatus === "all" || allowedStatus.includes(rawStatus) ? rawStatus : "all";
  const period = readPeriod(searchParams.get("period"));
  const [draft, setDraft] = useState(q);

  useEffect(() => {
    setDraft(q);
  }, [q]);

  useEffect(() => {
    setPendingPage((current) => (current === urlPage ? null : current));
  }, [urlPage]);

  useEffect(() => {
    setPendingQ((current) => (current === urlQ ? null : current));
  }, [urlQ]);

  const replace = (mutate: (next: URLSearchParams) => void) => {
    const next = new URLSearchParams(searchParams.toString());
    mutate(next);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const commitSearch = () => {
    const value = draft.trim();
    if (value === q) return;
    setPendingQ(value);
    setPendingPage(1);
    startTransition(() => {
      replace((next) => {
        if (value) next.set("q", value);
        else next.delete("q");
        next.delete("page");
      });
    });
  };

  const setPage = (nextPage: number) => {
    setPendingPage(nextPage);
    startTransition(() => {
      replace((next) => {
        if (nextPage <= 1) next.delete("page");
        else next.set("page", String(nextPage));
      });
    });
  };

  const setStatus = (value: string) => {
    setPendingPage(1);
    replace((next) => {
      if (!value || value === "all") next.delete("status");
      else next.set("status", value);
      next.delete("page");
    });
  };

  const setPeriod = (value: PeriodKey) => {
    setPendingPage(1);
    replace((next) => {
      if (value === "all") next.delete("period");
      else next.set("period", value);
      next.delete("page");
    });
  };

  return { q, page, status, period, draft, setDraft, commitSearch, setPage, setStatus, setPeriod };
}

function moneyUnits(value: string | null | undefined): bigint {
  const [whole, frac = ""] = (value ?? "").trim().split(".");
  const head = whole.replace(/\D/g, "") || "0";
  const tail = `${frac.replace(/\D/g, "")}00`.slice(0, 2);
  return BigInt(`${head}${tail}`);
}

function orderDiscountBadge(order: OpsOrder): ReactNode {
  const saved = moneyUnits(order.discount_fiat);
  const before = moneyUnits(order.amount_fiat) + saved;
  if (saved <= 0n || before <= 0n) return null;
  const hundredths = (saved * 10000n) / before;
  if (hundredths <= 0n) return null;
  const whole = hundredths / 100n;
  const frac = (hundredths % 100n).toString().padStart(2, "0").replace(/0+$/, "");
  const percent = frac ? `${whole}.${frac}` : `${whole}`;
  return (
    <span className="inline-flex min-h-7 items-center rounded-full bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] px-2.5 text-[11px] font-semibold text-danger">
      −{percent}%
    </span>
  );
}

export function formatWhen(value: string | null | undefined, locale: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date
    .toLocaleString(localeTag(locale), {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Tashkent",
    })
    .replace(/[\u202f\u00a0]/g, " ");
}

const STATUS_TONE: Record<string, string> = {
  pending_payment: "bg-[color-mix(in_srgb,#3b82f6_16%,transparent)] text-[#2563eb] dark:text-[#60a5fa]",
  paid: "bg-[color-mix(in_srgb,#6366f1_16%,transparent)] text-[#4f46e5] dark:text-[#a5b4fc]",
  processing: "bg-[color-mix(in_srgb,#f97316_18%,transparent)] text-[#ea580c] dark:text-[#fb923c]",
  completed: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  failed: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
  frozen: "bg-[color-mix(in_srgb,#0ea5e9_18%,transparent)] text-[#0284c7] dark:text-[#38bdf8]",
  cancelled: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
  active: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  blocked: "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger",
};

function clientStatus(customer: { is_blocked: boolean; is_frozen?: boolean }): "active" | "frozen" | "blocked" {
  if (customer.is_blocked) return "blocked";
  if (customer.is_frozen) return "frozen";
  return "active";
}

function statusLabel(copy: OpsCopy, status: string): string {
  return copy.statuses[status] ?? status.replaceAll("_", " ");
}

export function OrderStatus({ status, copy }: { status: string; copy: OpsCopy }) {
  const shown = consoleStatus(status);
  return <OpsStatusBadge status={shown} label={statusLabel(copy, shown)} />;
}

function OpsStatusBadge({ status, label }: { status: string; label: string }) {
  const done = status === "completed" || status === "active";
  const bad = status === "cancelled" || status === "failed" || status === "blocked";
  const Icon = done ? Check : bad ? X : Clock3;
  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold",
        STATUS_TONE[status] ?? "bg-inset text-ink",
      )}
    >
      <Icon className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden />
      {label}
    </span>
  );
}

const TYPE_TONE: Record<string, string> = {
  STARS: "bg-[color-mix(in_srgb,#f9a42f_18%,transparent)] text-[#b45309] dark:text-[#fbbf24]",
  PREMIUM: "bg-[color-mix(in_srgb,#6366f1_16%,transparent)] text-[#4f46e5] dark:text-[#a5b4fc]",
  GIFTS: "bg-[color-mix(in_srgb,#ec4899_16%,transparent)] text-[#db2777] dark:text-[#f9a8d4]",
  NFT: "bg-[color-mix(in_srgb,#8b5cf6_16%,transparent)] text-[#7c3aed] dark:text-[#c4b5fd]",
  USDT: "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  GRAM: "bg-[color-mix(in_srgb,#5a77f3_18%,transparent)] text-[#3d5ce0] dark:text-[#a5b4fc]",
};

const TYPE_ICON = {
  STARS: Star,
  PREMIUM: Crown,
  GIFTS: Gift,
  NFT: Sparkles,
  GRAM: Coins,
} as const;

export function TypeBadge({ symbol, label }: { symbol: string; label: string }) {
  const key = symbol.trim().toUpperCase();
  const Icon = TYPE_ICON[key as keyof typeof TYPE_ICON] ?? Sparkles;
  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold",
        TYPE_TONE[key] ?? "bg-inset text-ink",
      )}
    >
      <Icon className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden />
      {label}
    </span>
  );
}

function telegramHandle(value: string): string {
  return value.trim().replace(/^@+/, "");
}

export function isTelegramHandle(value: string): boolean {
  const handle = telegramHandle(value);
  return /^[A-Za-z][A-Za-z0-9_]{2,31}$/.test(handle);
}

export function TelegramUserLink({ username }: { username: string }) {
  const handle = telegramHandle(username);
  return (
    <a
      href={`https://t.me/${handle}`}
      target="_blank"
      rel="noreferrer"
      className="font-medium text-accent hover:underline"
      onClick={(event) => event.stopPropagation()}
    >
      {handle}
    </a>
  );
}

function personName(first: string, last: string): string {
  return [first, last]
    .filter(Boolean)
    .join(" ")
    .replace(/[\u200B-\u200D\u2060\uFEFF\u180E]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function ClientIdentity({
  first,
  last,
  photo,
}: {
  first: string;
  last: string;
  photo?: string | null;
}) {
  const label = personName(first, last);
  return (
    <span className="flex w-full min-w-0 items-center gap-2.5">
      <ProfileAvatar src={photo || null} className="h-8 w-8" iconClassName="h-4 w-4" />
      <span className="min-w-0 flex-1 truncate">{label || "—"}</span>
    </span>
  );
}

function orderClient(order: OpsOrder): { first: string; last: string; photo: string } {
  if (order.client_first_name || order.client_last_name) {
    return {
      first: order.client_first_name ?? "",
      last: order.client_last_name ?? "",
      photo: order.client_photo ?? "",
    };
  }
  const parts = order.client_name.trim().split(/\s+/).filter(Boolean);
  return {
    first: parts[0] ?? "",
    last: parts.slice(1).join(" "),
    photo: order.client_photo ?? "",
  };
}

function maskAddress(value: string): string {
  const clean = value.trim();
  if (clean.length <= 12) return clean;
  return `${clean.slice(0, 5)}...${clean.slice(-2)}`;
}

export function PartyValue({ value, copyLabel }: { value: string; copyLabel?: string }) {
  const raw = value.trim().replace(/^@+/, "");
  if (!raw || raw === "—") return "—";
  const shown = maskAddress(raw);
  const copyFull = () => {
    if (!copyLabel) return;
    void navigator.clipboard.writeText(raw).then(() => showToast(copyLabel, "success"));
  };
  return (
    <span
      role={copyLabel ? "button" : undefined}
      tabIndex={copyLabel ? 0 : undefined}
      title={raw}
      className="block max-w-full min-w-0 cursor-pointer truncate text-left font-medium text-accent hover:underline"
      onClick={(event) => {
        event.stopPropagation();
        copyFull();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        event.stopPropagation();
        copyFull();
      }}
    >
      {shown}
    </span>
  );
}

export function ActivityBadge({ online, copy }: { online: boolean; copy: OpsCopy }) {
  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-semibold",
        online
          ? "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success"
          : "bg-inset text-muted",
      )}
    >
      {online ? copy.customers.online : copy.customers.offline}
    </span>
  );
}

function tashkentDay(value: string | null | undefined): string {
  if (!value) return "";
  const at = new Date(value);
  if (Number.isNaN(at.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}

function chartDays(period: PeriodKey): string[] {
  const count = periodMaxDays(period) ?? 90;
  const days: string[] = [];
  const now = Date.now();
  for (let index = count - 1; index >= 0; index -= 1) {
    days.push(tashkentDay(new Date(now - index * 86_400_000).toISOString()));
  }
  return days;
}

export function OpsHome() {
  const { locale, copy } = useOpsLocale();
  const scope = useProject();
  const router = useLocalizedRouter();
  const me = useCachedQuery(
    "ops-me:v2",
    () => apiFetch<MeShellResponse>("/api/me?view=shell"),
    { bypassStoreGate: true, staleMs: 15_000 },
  );

  useEffect(() => {
    if (scope !== "all" || !me.data) return;
    const role = me.data.ops_role ?? "";
    if (role === "starpay" || role === "bitz") {
      router.replace(`/p/${role}`);
      return;
    }
    if (role === "owner") {
      router.replace(`/p/${readSavedProject()}`);
    }
  }, [scope, me.data, router]);

  const project = scope === "starpay" || scope === "bitz" ? scope : "all";
  const role = me.data?.ops_role ?? "";
  const canLoad =
    project === "all" ? role === "owner" : role === "owner" || role === project;
  const concrete = project === "all" ? null : project;
  const [period, setPeriod] = useState<PeriodKey>("7d");
  const [periodOpen, setPeriodOpen] = useState(false);
  const filters = useMemo(() => getFilterCopy(locale), [locale]);
  const refreshMs = useOpsFallbackRefreshMs();
  const stats = useCachedQuery(
    canLoad ? `ops-stats:v3:${project}` : null,
    () => fetchOpsStats(project),
    concrete
      ? { bypassStoreGate: true, refreshMs, staleMs: 8_000 }
      : { bypassStoreGate: true },
  );
  const ordersQuery = useCachedQuery(
    concrete && canLoad ? `ops-orders:v2:${concrete}` : null,
    () => fetchOpsOrders(concrete as OpsProject, { limit: LIST_LIMIT, offset: 0, q: "" }),
    { bypassStoreGate: true, refreshMs, staleMs: 5_000 },
  );
  const periodOptions = useMemo(
    () => PERIOD_ORDER.map((value) => ({ value, label: filters.periods[value] })),
    [filters.periods],
  );
  const ranged = useMemo(
    () =>
      (ordersQuery.data?.items ?? []).filter((order) =>
        withinPeriodInTimezone(order.created_at, period, "Asia/Tashkent"),
      ),
    [ordersQuery.data?.items, period],
  );
  const labels = useMemo(() => chartDays(period), [period]);
  const values = useMemo(() => {
    const totals = new Map(labels.map((day) => [day, 0]));
    for (const order of ranged) {
      if (order.status !== "completed") continue;
      const day = tashkentDay(order.completed_at || order.created_at);
      if (!totals.has(day)) continue;
      totals.set(day, (totals.get(day) ?? 0) + Number(order.amount_fiat || 0));
    }
    return labels.map((day) => totals.get(day) ?? 0);
  }, [labels, ranged]);
  const recent = useMemo(
    () =>
      [...(ordersQuery.data?.items ?? [])]
        .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""))
        .slice(0, 5),
    [ordersQuery.data?.items],
  );

  if (me.data && !me.data.ops_role) {
    return <p className="text-sm text-muted">{copy.forbidden}</p>;
  }
  if (stats.error && !stats.data) return <QueryError error={stats.error} onRetry={() => stats.reload()} />;
  if (!stats.data) {
    return <div className="storebox-skeleton h-28 rounded-2xl" />;
  }

  const cards = [
    [copy.home.orders, String(stats.data.completed_today)],
    [copy.home.revenue, formatMoney(stats.data.revenue_today, stats.data.revenue_currency, locale)],
    [copy.home.customers, String(stats.data.customers_today)],
    [copy.home.visitors, String(stats.data.visitors_today)],
  ] as const;
  const total = ranged.length;
  const share = (count: number) => (total === 0 ? 0 : Math.round((count / total) * 100));
  const paidCount = ranged.filter((order) =>
    ["paid", "processing", "completed", "frozen"].includes(consoleStatus(order.status)),
  ).length;
  const progressCount = ranged.filter((order) =>
    ["paid", "processing", "frozen"].includes(consoleStatus(order.status)),
  ).length;
  const completedCount = ranged.filter((order) => order.status === "completed").length;
  const funnel = [
    [copy.home.funnelOrders, share(total)],
    [copy.home.funnelPaid, share(paidCount)],
    [copy.home.funnelProgress, share(progressCount)],
    [copy.home.funnelCompleted, share(completedCount)],
  ] as const;
  const conversion = (
    <section className="flex h-full min-h-0 flex-col rounded-2xl bg-surface p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-ink">{copy.home.conversion}</h2>
      <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-ink">{share(completedCount)}%</p>
      <ul className="mt-auto space-y-5 pt-5">
        {funnel.map(([label, percent]) => (
          <li key={label}>
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
              <span className="text-muted">{label}</span>
              <span className="font-medium tabular-nums text-ink">{percent}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-inset">
              <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(([label, value]) => (
          <article key={label} className="rounded-2xl bg-surface p-4">
            <p className="text-xs font-medium text-muted">{label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-ink sm:text-2xl">{value}</p>
          </article>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_17.5rem] xl:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="rounded-2xl bg-surface p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-ink sm:text-base">{copy.home.sales}</h2>
              <FilterMenu
                label={filters.periods[period]}
                sheetTitle={filters.sheetPeriod}
                value={period}
                options={periodOptions}
                open={periodOpen}
                onOpenChange={setPeriodOpen}
                onChange={(value) => setPeriod(value as PeriodKey)}
                className="[&_button]:h-10 [&_button]:bg-inset [&_button]:px-3 [&_button]:text-xs"
              />
            </div>
            <TrendChart className="h-[300px] w-full" labels={labels} values={values} ariaLabel={copy.home.sales} valueFormat="money" locale={locale} />
          </section>
          <div className="flex flex-col gap-4 xl:hidden">
            {concrete ? (
              <ProjectBotCard
                project={concrete}
                active={!stats.data.maintenance}
                username={stats.data.bot_username || ""}
                copy={copy.home.bot}
              />
            ) : null}
            {conversion}
          </div>
          <section className="rounded-2xl bg-surface p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-ink sm:text-base">{copy.home.recent}</h2>
              {concrete ? (
                <LocalizedLink
                  href={`/p/${concrete}/orders`}
                  className="inline-flex min-h-10 items-center rounded-full bg-inset px-3 text-xs font-medium text-muted transition-colors hover:text-ink"
                >
                  {copy.home.viewAll}
                </LocalizedLink>
              ) : null}
            </div>
            {recent.length === 0 ? (
              <TableEmptyState
                icon={ShoppingBag}
                title={copy.orders.empty}
                description={copy.orders.empty}
                className="bg-transparent px-4 py-10 sm:py-12"
              />
            ) : (
              <>
                <MobileTableCardList tone="inset">
                  {recent.map((order) => {
                    return (
                      <MobileTableCard
                        key={order.id}
                        title={formatOrderRef(String(order.number))}
                        onClick={() => concrete && router.push(`/p/${concrete}/orders/${order.id}`)}
                      >
                        <MobileTableDetailRow
                          label={copy.columns.client}
                          value={<ClientIdentity {...orderClient(order)} />}
                        />
                        <MobileTableDetailRow
                          label={copy.columns.amount}
                          value={<span className="font-medium tabular-nums">{formatMoney(order.amount_fiat, order.fiat_currency, locale)}</span>}
                        />
                        <MobileTableDetailRow
                          label={copy.columns.status}
                          value={<OrderStatus status={order.status} copy={copy} />}
                        />
                      </MobileTableCard>
                    );
                  })}
                </MobileTableCardList>
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full min-w-[28rem] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs font-medium text-muted">
                        <th className="pb-4 pr-3 font-medium">{copy.columns.number}</th>
                        <th className="pb-4 pr-3 font-medium">{copy.columns.client}</th>
                        <th className="pb-4 pr-3 font-medium">{copy.columns.amount}</th>
                        <th className="pb-4 font-medium">{copy.columns.status}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {recent.map((order) => {
                        const href = concrete ? `/p/${concrete}/orders/${order.id}` : "";
                        return (
                          <tr key={order.id} className="group">
                            <td className="p-0">
                              <LocalizedLink href={href} className="block py-5 pr-3 text-xs font-semibold tabular-nums text-ink transition-colors group-hover:text-accent sm:text-sm">
                                {formatOrderRef(String(order.number))}
                              </LocalizedLink>
                            </td>
                            <td className="p-0">
                              <LocalizedLink href={href} tabIndex={-1} className="flex py-5 pr-3 text-xs text-ink sm:text-sm">
                                <ClientIdentity {...orderClient(order)} />
                              </LocalizedLink>
                            </td>
                            <td className="p-0">
                              <LocalizedLink href={href} tabIndex={-1} className="block py-5 pr-3 text-xs font-medium tabular-nums text-ink sm:text-sm">
                                {formatMoney(order.amount_fiat, order.fiat_currency, locale)}
                              </LocalizedLink>
                            </td>
                            <td className="p-0">
                              <LocalizedLink href={href} tabIndex={-1} className="flex py-5">
                                <OrderStatus status={order.status} copy={copy} />
                              </LocalizedLink>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </div>
        <div className="hidden xl:sticky xl:top-4 xl:flex xl:flex-col xl:gap-4">
          {concrete ? (
            <ProjectBotCard
              project={concrete}
              active={!stats.data.maintenance}
              username={stats.data.bot_username || ""}
              copy={copy.home.bot}
            />
          ) : null}
          {conversion}
        </div>
      </div>
    </div>
  );
}

const PROJECT_BOT: Record<OpsProject, string> = {
  starpay: "starpay_bot",
  bitz: "bitz_bot",
};

function ProjectBotCard({
  project,
  active,
  username,
  copy,
}: {
  project: OpsProject;
  active: boolean;
  username: string;
  copy: OpsCopy["home"]["bot"];
}) {
  const handle = (username || PROJECT_BOT[project]).replace(/^@/, "").trim();
  const href = `https://t.me/${handle}`;
  return (
    <section
      className={cn(
        "rounded-2xl p-4 sm:p-5",
        active
          ? "bg-[color-mix(in_srgb,var(--accent)_12%,var(--surface))]"
          : "bg-surface",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink">{copy.title}</h2>
        <span
          className={cn(
            "inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-semibold",
            active
              ? "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success"
              : "bg-inset text-muted",
          )}
        >
          {active ? copy.active : copy.maintenance}
        </span>
      </div>
      <Button
        variant="outline"
        className="mt-4 h-10 w-full rounded-full text-sm"
        href={href}
        target="_blank"
        rel="noreferrer"
      >
        <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
        {copy.open}
      </Button>
    </section>
  );
}

function storeBotPreset(project: OpsProject): BotResponse {
  const bitz = project === "bitz";
  return {
    display_name: bitz ? "Bitz" : "StarPay",
    username: bitz ? "bitz_bot" : "starpay_bot",
    description: bitz
      ? "Обмен и отправка GRAM в Telegram"
      : "Оплата звёзд, Premium и подарков в Telegram",
    token_masked: "123456789:••••••••••••••••••••",
    token_last4: "AbCd",
    has_token: true,
    welcome_enabled: true,
    welcome_message: bitz
      ? "Привет. Здесь можно купить GRAM."
      : "Привет. Здесь можно купить звёзды, Premium и подарки.",
    is_running: !bitz,
    stats: { messages_7d: 0, users_7d: 0, orders_7d: 0 },
    telegram: null,
  };
}

export function OpsStoreSettings() {
  const { locale } = useOpsLocale();
  const scope = useProject();
  const project = scope === "bitz" ? "bitz" : "starpay";
  return (
    <BotSettingsPanel
      locale={locale}
      bot={storeBotPreset(project)}
      hideWelcome
      hideDelivery
      inlineIntegrations
      opsMode
    />
  );
}

function prefetchNeighborPages(
  page: number,
  pageCount: number,
  keyFor: (target: number) => string,
  load: (target: number) => Promise<unknown>,
  attempted: Set<string>,
) {
  const targets = [page - 1, page + 1, page + 2].filter(
    (target, index, all) => target >= 1 && target <= pageCount && target !== page && all.indexOf(target) === index,
  );
  for (const target of targets) {
    const key = keyFor(target);
    if (attempted.has(key)) continue;
    attempted.add(key);
    if (peekQueryCache(key) !== undefined) continue;
    void fetchQueryCache(key, () => load(target)).catch(() => undefined);
  }
}

function usePrefetchAttempts(listKey: string | null): Set<string> {
  const attempts = useRef<{ key: string | null; seen: Set<string> }>({ key: listKey, seen: new Set() });
  if (attempts.current.key !== listKey) {
    attempts.current = { key: listKey, seen: new Set() };
  }
  return attempts.current.seen;
}

export function OpsOrders() {
  const { locale, copy } = useOpsLocale();
  const router = useLocalizedRouter();
  const scope = useProject();
  const project = scope === "starpay" || scope === "bitz" ? scope : null;
  const filters = useMemo(() => getFilterCopy(locale), [locale]);
  const list = useOpsTableQuery(ORDER_STATUSES);
  const { page, status, period, setPage, setStatus, setPeriod } = list;
  const [openMenu, setOpenMenu] = useState<"period" | "status" | null>(null);
  const days = periodMaxDays(period) ?? 0;
  const ordersKey = project ? opsOrdersKey(project, page, list.q, status, period) : null;
  const refreshMs = useOpsFallbackRefreshMs();
  const query = useCachedQuery(
    ordersKey,
    () =>
      fetchOpsOrders(project as OpsProject, {
        limit: TABLE_PAGE_SIZE,
        offset: (page - 1) * TABLE_PAGE_SIZE,
        q: list.q,
        status: status === "all" ? "" : status,
        days,
      }),
    { bypassStoreGate: true, refreshMs, staleMs: OPS_ORDERS_STALE_MS },
  );
  const shownOrders = query.queryKey === ordersKey ? query.data : undefined;

  const periodOptions = useMemo(
    () => PERIOD_ORDER.map((value) => ({ value, label: filters.periods[value] })),
    [filters.periods],
  );
  const statusOptions = useMemo(
    () => [
      { value: "all", label: copy.pager.statusAll },
      ...ORDER_STATUSES.map((value) => ({ value, label: statusLabel(copy, value) })),
    ],
    [copy],
  );

  const total = shownOrders?.total ?? 0;
  const pageCount = shownOrders ? Math.max(1, Math.ceil(total / TABLE_PAGE_SIZE) || 1) : page;
  const paged = {
    page,
    pageCount,
    total,
    from: total === 0 ? 0 : (page - 1) * TABLE_PAGE_SIZE + 1,
    to: Math.min(page * TABLE_PAGE_SIZE, total),
    items: shownOrders?.items ?? [],
  };

  useEffect(() => {
    if (!shownOrders) return;
    const count = Math.max(1, Math.ceil((shownOrders.total || 0) / TABLE_PAGE_SIZE) || 1);
    if (page > count) setPage(count);
  }, [page, setPage, shownOrders]);

  const neighborCount = shownOrders ? Math.max(1, Math.ceil((shownOrders.total || 0) / TABLE_PAGE_SIZE) || 1) : 0;
  const prefetched = usePrefetchAttempts(ordersKey);
  useEffect(() => {
    if (!project || !neighborCount) return;
    prefetchNeighborPages(
      page,
      neighborCount,
      (target) => opsOrdersKey(project, target, list.q, status, period),
      (target) =>
        fetchOpsOrders(project, {
          limit: TABLE_PAGE_SIZE,
          offset: (target - 1) * TABLE_PAGE_SIZE,
          q: list.q,
          status: status === "all" ? "" : status,
          days,
        }),
      prefetched,
    );
  }, [days, list.q, neighborCount, page, period, prefetched, project, status]);

  if (!project) return <p className="text-sm text-muted">{copy.forbidden}</p>;
  if (query.error && !shownOrders) return <QueryError error={query.error} onRetry={() => query.reload()} />;
  if (!shownOrders) return <TableRowsSkeleton columns={7} label={copy.orders.title} />;

  const statusButtonLabel =
    status === "all"
      ? `${filters.statusPrefix}${copy.pager.statusAll}`
      : `${filters.statusPrefix}${statusLabel(copy, status)}`;

  return (
    <div className="flex flex-col gap-4">
      <DashboardToolbar
        search={
          <DashboardToolbarSearch
            value={list.draft}
            onChange={list.setDraft}
            onSubmit={list.commitSearch}
            placeholder={copy.orders.search}
          />
        }
        filters={
          <>
            <FilterMenu
              label={filters.periods[period]}
              sheetTitle={filters.sheetPeriod}
              value={period}
              options={periodOptions}
              open={openMenu === "period"}
              onOpenChange={(next) => setOpenMenu(next ? "period" : null)}
              onChange={(value) => setPeriod(value as PeriodKey)}
            />
            <FilterMenu
              label={statusButtonLabel}
              sheetTitle={filters.sheetStatus}
              value={status}
              options={statusOptions}
              open={openMenu === "status"}
              onOpenChange={(next) => setOpenMenu(next ? "status" : null)}
              onChange={setStatus}
            />
          </>
        }
      />
      {paged.total === 0 ? (
        <TableEmptyState icon={ShoppingBag} title={copy.orders.empty} description={copy.orders.search} />
      ) : (
        <>
          <MobileTableCardList>
            {paged.items.map((order) => {
              const typeRow = (
                <MobileTableDetailRow
                  label={copy.columns.type}
                  value={<TypeBadge symbol={order.asset_symbol} label={copy.assetTypes[order.asset_symbol.toUpperCase()] ?? order.asset_symbol} />}
                />
              );
              const coinRow = (
                <MobileTableDetailRow
                  label={copy.columns.coin}
                  value={<TypeBadge symbol={order.asset_symbol} label={order.asset_symbol.trim().toUpperCase() || "GRAM"} />}
                />
              );
              const partyRow = (
                <MobileTableDetailRow
                  label={project === "bitz" ? copy.columns.destination : copy.columns.counterparty}
                  value={<PartyValue value={order.counterparty} copyLabel={copy.copied} />}
                />
              );
              const amountRow = (
                <MobileTableDetailRow
                  label={copy.columns.amount}
                  value={<span className="font-semibold tabular-nums">{formatMoney(order.amount_fiat, order.fiat_currency, locale)}</span>}
                />
              );
              const statusRow = (
                <MobileTableDetailRow
                  label={copy.columns.status}
                  value={<OrderStatus status={order.status} copy={copy} />}
                />
              );
              return (
                <MobileTableCard
                  key={order.id}
                  title={String(order.number)}
                  onClick={() => router.push(`/p/${project}/orders/${order.id}`)}
                >
                  <MobileTableDetailRow label={copy.columns.client} value={<ClientIdentity {...orderClient(order)} />} />
                  {project === "starpay" ? (
                    <>
                      {typeRow}
                      {amountRow}
                      {partyRow}
                      {statusRow}
                    </>
                  ) : (
                    <>
                      {coinRow}
                      {amountRow}
                      {partyRow}
                      {statusRow}
                    </>
                  )}
                  <MobileTableDetailRow label={copy.columns.date} value={formatWhen(order.created_at, locale)} />
                </MobileTableCard>
              );
            })}
          </MobileTableCardList>
          <section className="hidden overflow-hidden rounded-2xl bg-surface lg:block">
            <div className="overflow-x-auto">
              <table className={cn("w-full table-fixed border-collapse text-left text-sm", project === "starpay" ? "min-w-[58rem]" : "min-w-[48rem]")}>
                <thead>
                  <tr className="border-b border-border text-xs font-medium text-muted">
                    <th className="h-14 w-24 pl-4 pr-3 align-middle font-medium">{copy.columns.number}</th>
                    <th className="h-14 w-56 pr-3 align-middle font-medium">{copy.columns.client}</th>
                    {project === "starpay" ? <th className="h-14 pr-3 align-middle font-medium">{copy.columns.type}</th> : null}
                    {project === "bitz" ? <th className="h-14 pr-3 align-middle font-medium">{copy.columns.coin}</th> : null}
                    {project === "starpay" || project === "bitz" ? <th className="h-14 pr-3 align-middle font-medium">{copy.columns.amount}</th> : null}
                    <th className="h-14 pr-3 align-middle font-medium">{project === "bitz" ? copy.columns.destination : copy.columns.counterparty}</th>
                    <th className="h-14 pr-3 align-middle font-medium">{copy.columns.status}</th>
                    <th className="h-14 pr-4 align-middle font-medium">{copy.columns.date}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paged.items.map((order) => (
                    <tr
                      key={order.id}
                      className="cursor-pointer align-middle transition-colors hover:bg-inset/40"
                      onClick={() => router.push(`/p/${project}/orders/${order.id}`)}
                    >
                      <td className="py-5 pl-4 pr-3 text-xs font-semibold tabular-nums text-ink sm:text-sm">{order.number}</td>
                      <td className="w-56 max-w-56 overflow-hidden py-5 pr-3 text-sm font-medium text-ink">
                        <ClientIdentity {...orderClient(order)} />
                      </td>
                      {project === "starpay" ? (
                        <td className="py-5 pr-3">
                          <TypeBadge symbol={order.asset_symbol} label={copy.assetTypes[order.asset_symbol.toUpperCase()] ?? order.asset_symbol} />
                        </td>
                      ) : null}
                      {project === "bitz" ? (
                        <td className="py-5 pr-3">
                          <TypeBadge symbol={order.asset_symbol} label={order.asset_symbol.trim().toUpperCase() || "GRAM"} />
                        </td>
                      ) : null}
                      <td className="py-5 pr-3 text-xs font-semibold tabular-nums text-ink sm:text-sm">{formatMoney(order.amount_fiat, order.fiat_currency, locale)}</td>
                      <td className="max-w-40 overflow-hidden py-5 pr-3 text-sm text-muted">
                        <PartyValue value={order.counterparty} copyLabel={copy.copied} />
                      </td>
                      <td className="py-5 pr-3">
                        <OrderStatus status={order.status} copy={copy} />
                      </td>
                      <td className="py-5 pr-4 text-xs text-muted sm:text-sm">{formatWhen(order.created_at, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
      <TablePagination
        page={paged.page}
        pageCount={paged.pageCount}
        total={paged.total}
        showing={formatShowingLabel(copy.pager.showing, copy.pager.showingTotal, paged)}
        onPageChange={setPage}
      />
    </div>
  );
}

function shopStatus(raw: string): OrderStatus {
  switch (consoleStatus(raw)) {
    case "pending_payment":
      return "new";
    case "paid":
      return "confirmed";
    case "processing":
      return "assembling";
    case "completed":
      return "completed";
    case "frozen":
      return "delivering";
    case "failed":
    case "cancelled":
      return "cancelled";
    default:
      return "new";
  }
}

function ruCount(count: number, one: string, few: string, many: string): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  const word =
    mod10 === 1 && mod100 !== 11
      ? one
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? few
        : many;
  return `${count} ${word}`;
}

function premiumPeriod(months: number, locale: string): string {
  if (!Number.isFinite(months) || months <= 0) return "—";
  const whole = Math.round(months);
  if (whole % 12 === 0) {
    const years = whole / 12;
    if (locale === "ru") return ruCount(years, "год", "года", "лет");
    if (locale === "uz") return years === 1 ? "1 yil" : `${years} yil`;
    return years === 1 ? "1 year" : `${years} years`;
  }
  if (locale === "ru") return ruCount(whole, "месяц", "месяца", "месяцев");
  if (locale === "uz") return whole === 1 ? "1 oy" : `${whole} oy`;
  return whole === 1 ? "1 month" : `${whole} months`;
}

function assetLabel(order: OpsOrder, project: OpsProject, copy: OpsCopy): string {
  const symbol = (order.asset_symbol || "").toUpperCase();
  if (project === "bitz") return symbol || "GRAM";
  return copy.assetTypes[symbol] || order.asset_symbol || "—";
}

function opsOrderToStore(order: OpsOrder, project: OpsProject, copy: OpsCopy): OrderDetail {
  const identity = orderClient(order);
  const name = `${identity.first} ${identity.last}`.trim() || order.client_name || "—";
  const created = order.created_at || new Date(0).toISOString();
  const status = shopStatus(order.status);
  const events: OrderStatusEvent[] = [
    { from_status: null, status: "new", at: created, comment: null, actor: null },
  ];
  if (order.paid_at) {
    events.push({ from_status: "new", status: "confirmed", at: order.paid_at, comment: null, actor: null });
  }
  if (status === "assembling" || status === "delivering" || status === "completed") {
    events.push({
      from_status: "confirmed",
      status: status === "completed" ? "assembling" : status,
      at:
        status === "completed"
          ? order.paid_at || order.updated_at || created
          : order.updated_at || order.paid_at || created,
      comment: order.freeze_reason || null,
      actor: null,
    });
  }
  if (order.completed_at || status === "completed") {
    events.push({
      from_status: "delivering",
      status: "completed",
      at: order.completed_at || order.updated_at || created,
      comment: null,
      actor: null,
    });
  }
  if (status === "cancelled") {
    events.push({
      from_status: "new",
      status: "cancelled",
      at: order.failed_at || order.updated_at || created,
      comment: order.failure_reason || null,
      actor: null,
    });
  }
  return {
    id: order.number,
    number: String(order.number),
    status,
    currency: order.fiat_currency || "UZS",
    total: order.amount_fiat,
    created_at: created,
    updated_at: order.updated_at || created,
    customer: {
      id: order.client_id,
      display_name: name,
      username: telegramHandle(order.client_username || ""),
      phone: null,
      email: null,
    },
    delivery: {
      method: null,
      address: telegramHandle(order.counterparty || "") || null,
      cost: "0",
      date: null,
    },
    items: [
      {
        id: order.number,
        product_id: null,
        name: order.gift?.title || assetLabel(order, project, copy),
        sku: null,
        category_id: null,
        image_url: order.gift?.photo || null,
        variant_label: null,
        discount_amount: "0",
        quantity: order.gift
          ? Math.max(1, Number(order.gift.quantity) || 1)
          : Number(order.amount_crypto) > 0
            ? Number(order.amount_crypto)
            : 0,
        unit_price: order.gift
          ? divideMoney(priceBeforeDiscount(order), String(Math.max(1, Number(order.gift.quantity) || 1)))
          : Number(order.amount_crypto) > 0
            ? divideMoney(priceBeforeDiscount(order), order.amount_crypto)
            : priceBeforeDiscount(order),
        line_total: order.amount_fiat,
        tone: null,
      },
    ],
    status_events: events,
    payment: {
      status:
        consoleStatus(order.status) === "cancelled" || consoleStatus(order.status) === "failed"
          ? "cancelled"
          : order.paid_at
            ? "succeeded"
            : "pending",
      method: "card",
      amount: order.amount_fiat,
      currency: order.fiat_currency || "UZS",
      paid_at: order.paid_at || "",
      reference: String(order.number),
      has_receipt: false,
    },
  };
}

function opsCustomerToStore(customer: OpsCustomer): CustomerDetail {
  const handle = telegramHandle(customer.username || "");
  const display = `${customer.first_name} ${customer.last_name}`.trim() || handle || "—";
  return {
    id: customer.id,
    first_name: customer.first_name,
    last_name: customer.last_name,
    username: handle,
    display_name: display,
    photo_url: customer.photo?.trim() || "",
    phone: null,
    telegram_id: customer.telegram_id,
    orders_count: customer.orders_count ?? 0,
    total_spent: fiatWhole(customer.spent),
    last_order_at: customer.last_order_at ?? null,
    status: clientStatus(customer),
    created_at: customer.created_at || new Date(0).toISOString(),
    is_frozen: Boolean(customer.is_frozen) && !customer.is_blocked,
    is_blocked: customer.is_blocked,
    presence: {
      online: Boolean(customer.online),
      last_seen_at: customer.last_seen_at ?? null,
    },
    last_session:
      customer.device || customer.location
        ? {
            device_label: customer.device?.trim() || "",
            location: customer.location?.trim() || "",
            started_at: customer.last_seen_at || customer.created_at || "",
          }
        : null,
  };
}

function opsOrderToListItem(order: OpsOrder, project: OpsProject, copy: OpsCopy): OrderListItem & {
  opsStatus: string;
  opsStatusLabel: string;
  lineLabel: string;
  assetSymbol: string;
  counterparty: string;
  amountFiat: string;
  fiatCurrency: string;
  rawStatus: string;
} {
  const shown = consoleStatus(order.status);
  const label = assetLabel(order, project, copy);
  return {
    id: order.number,
    number: String(order.number),
    customer_name: order.client_name,
    customer_username: telegramHandle(order.client_username || ""),
    total: fiatWhole(order.amount_fiat),
    status: shopStatus(order.status),
    created_at: order.created_at || new Date(0).toISOString(),
    products: [{ name: label, qty: 1, tone: null, image_url: null }],
    opsStatus: shown,
    opsStatusLabel: statusLabel(copy, shown),
    lineLabel: label,
    assetSymbol: order.asset_symbol,
    counterparty: telegramHandle(order.counterparty || ""),
    amountFiat: order.amount_fiat,
    fiatCurrency: order.fiat_currency,
    rawStatus: order.status,
  };
}

function OrderInfoPanel({
  order,
  project,
  copy,
  locale,
}: {
  order: OpsOrder;
  project: OpsProject;
  copy: OpsCopy;
  locale: string;
}) {
  const router = useLocalizedRouter();
  const identity = orderClient(order);
  const clientHref = order.client_id ? `/p/${project}/customers/${order.client_id}` : null;
  const typeLabel = project === "bitz"
    ? order.asset_symbol.trim().toUpperCase() || "GRAM"
    : copy.assetTypes[order.asset_symbol.toUpperCase()] ?? order.asset_symbol;
  const clientValue = (
    <span className="inline-flex min-w-0 items-center justify-end gap-2.5">
      <ProfileAvatar src={identity.photo || null} className="h-8 w-8" iconClassName="h-4 w-4" />
      <span className="min-w-0 truncate">{[identity.first, identity.last].filter(Boolean).join(" ") || "—"}</span>
    </span>
  );
  return (
    <section className="rounded-2xl bg-surface p-4 sm:p-5">
      <h2 className="mb-4 text-sm font-semibold text-ink sm:text-base">{copy.customers.info}</h2>
      <div className="divide-y divide-border">
        <InfoLine label={copy.columns.client}>
          {clientHref ? (
            <button
              type="button"
              onClick={() => router.push(clientHref)}
              className="max-w-full text-left font-medium text-ink transition-colors hover:text-accent"
            >
              {clientValue}
            </button>
          ) : (
            clientValue
          )}
        </InfoLine>
        <InfoLine label={project === "bitz" ? copy.columns.coin : copy.columns.type}>
          <TypeBadge symbol={order.asset_symbol} label={typeLabel} />
        </InfoLine>
        <InfoLine label={copy.columns.amount}>
          <span className="font-semibold tabular-nums">{formatMoney(order.amount_fiat, order.fiat_currency, locale)}</span>
        </InfoLine>
        <InfoLine label={project === "bitz" ? copy.columns.destination : copy.columns.counterparty}>
          <PartyValue value={order.counterparty} copyLabel={copy.copied} />
        </InfoLine>
        <InfoLine label={copy.columns.status}>
          <OrderStatus status={order.status} copy={copy} />
        </InfoLine>
        <InfoLine label={copy.columns.date}>{formatWhen(order.created_at, locale)}</InfoLine>
      </div>
    </section>
  );
}

function InfoLine({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
      <span className="text-xs font-medium text-muted">{label}</span>
      <div className="min-w-0 max-w-[70%] text-right text-sm text-ink">{children}</div>
    </div>
  );
}

const PROCESSABLE = new Set(["pending_payment", "paid", "fulfilling", "swapping", "sending", "failed"]);
const NOT_FREEZABLE = new Set(["completed", "cancelled", "expired", "frozen", "pending_payment", "quote"]);

function OrderActionBar({
  order,
  project,
  copy,
  onDone,
}: {
  order: OpsOrder;
  project: OpsProject;
  copy: OpsCopy;
  onDone: (order: OpsOrder) => void;
}) {
  const [pending, setPending] = useState<OpsAction | null>(null);
  const [ask, setAsk] = useState<OpsAction | null>(null);
  const frozen = order.status === "frozen";
  const manualPremium =
    (order.asset_symbol || "").toUpperCase() === "PREMIUM" && Number(order.amount_crypto) === 1;
  const fulfillAction: OpsAction = manualPremium ? "complete" : "process";
  const canProcess = PROCESSABLE.has(order.status);
  const canFreeze = !NOT_FREEZABLE.has(order.status);
  const askAllowed =
    ask === "process" || ask === "complete"
      ? canProcess
      : ask === "freeze"
        ? canFreeze
        : ask === "unfreeze"
          ? frozen
          : false;
  if (ask !== null && !askAllowed && pending === null) setAsk(null);
  if (!canProcess && !canFreeze && !frozen) return null;

  const run = (action: OpsAction) => {
    if (pending) return;
    setPending(action);
    void postOpsOrderAction(project, order.id, action)
      .then((next) => {
        onDone(next);
        showToast(copy.order.saved, "success");
        setAsk(null);
      })
      .catch((error: unknown) => {
        showToast(error instanceof ApiError ? error.message : copy.retry, "error");
      })
      .finally(() => setPending(null));
  };

  return (
    <>
      {canProcess ? (
        <Button
          type="button"
          variant="accent"
          className="h-10 min-h-10 shrink-0 rounded-full px-4 text-sm"
          disabled={pending != null}
          onClick={() => setAsk(fulfillAction)}
        >
          {copy.order.actions[fulfillAction]}
        </Button>
      ) : null}
      {frozen ? (
        <Button
          type="button"
          variant="danger"
          className="h-10 min-h-10 shrink-0 rounded-full px-4 text-sm"
          disabled={pending != null}
          onClick={() => setAsk("unfreeze")}
        >
          {copy.order.actions.unfreeze}
        </Button>
      ) : canFreeze ? (
        <Button
          type="button"
          variant="danger"
          className="h-10 min-h-10 shrink-0 rounded-full px-4 text-sm"
          disabled={pending != null}
          onClick={() => setAsk("freeze")}
        >
          {copy.order.actions.freeze}
        </Button>
      ) : null}
      <ConfirmModal
        open={ask === "process" || ask === "complete" || ask === "freeze" || ask === "unfreeze"}
        title={
          ask === "process" || ask === "complete" || ask === "freeze" || ask === "unfreeze"
            ? copy.order.prompts[ask].title
            : ""
        }
        description={
          ask === "process" || ask === "complete" || ask === "freeze" || ask === "unfreeze"
            ? copy.order.prompts[ask].description
            : ""
        }
        confirmLabel={copy.order.modalConfirm}
        cancelLabel={copy.order.dismiss}
        loading={pending != null}
        danger={false}
        onConfirm={() => {
          if (ask === "process" || ask === "complete" || ask === "freeze" || ask === "unfreeze") run(ask);
        }}
        onClose={() => {
          if (pending == null) setAsk(null);
        }}
      />
    </>
  );
}

export function OpsOrderDetail({ orderId }: { orderId: string }) {
  const { locale, copy } = useOpsLocale();
  const scope = useProject();
  const project = scope === "starpay" || scope === "bitz" ? scope : null;
  const refreshMs = useOpsFallbackRefreshMs();
  const query = useCachedQuery(
    project ? `ops-order:v4:${project}:${orderId}` : null,
    () => fetchOpsOrder(project as OpsProject, orderId),
    { bypassStoreGate: true, refreshMs, staleMs: 3_000 },
  );
  const order = query.data ?? null;

  if (!project) return <p className="text-sm text-muted">{copy.forbidden}</p>;
  if (query.error && !query.data) return <QueryError error={query.error} onRetry={() => query.reload()} />;
  if (!order) return <div className="storebox-skeleton h-48 rounded-2xl" />;

  const premium = order.asset_symbol.trim().toUpperCase() === "PREMIUM";
  const premiumMonths = Math.round(Number(order.amount_crypto));

  return (
    <OrderDetailView
      copy={getOrderDetailCopy(locale)}
      orderId={order.number}
      locale={locale}
      preset={opsOrderToStore(order, project, copy)}
      customerHref={order.client_id ? `/p/${project}/customers/${order.client_id}` : undefined}
      infoPanel={<OrderInfoPanel order={order} project={project} copy={copy} locale={locale} />}
      itemsColumnLabel={
        order.gift?.title
          ? copy.columns.product
          : project === "bitz"
            ? copy.columns.coin
            : copy.columns.type
      }
      hideUnitPrice={premium}
      qtyLabel={premium ? copy.columns.period : undefined}
      renderQty={premium ? () => premiumPeriod(premiumMonths, locale) : undefined}
      renderItemValue={() =>
        order.gift?.title ? (
          <span className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-inset p-1 text-muted">
              {order.gift.photo ? (
                <img src={order.gift.photo} alt="" className="h-full w-full rounded-lg object-contain" />
              ) : (
                <Gift className="h-4 w-4" strokeWidth={1.75} />
              )}
            </span>
            <span className="min-w-0 truncate text-sm font-medium text-ink">{order.gift.title}</span>
          </span>
        ) : (
          <TypeBadge
            symbol={order.asset_symbol}
            label={
              project === "bitz"
                ? order.asset_symbol.trim().toUpperCase() || "GRAM"
                : copy.assetTypes[order.asset_symbol.toUpperCase()] ?? order.asset_symbol
            }
          />
        )
      }
      lineDiscount={orderDiscountBadge(order)}
      headerActions={
        <OrderActionBar
          order={order}
          project={project}
          copy={copy}
          onDone={(next) => {
            query.mutate(next);
            markQueryCacheStale("ops-orders:");
            markQueryCacheStale("ops-stats:");
            markQueryCacheStale("ops-customer-orders:");
            markQueryCacheStale("ops-customers:");
            markQueryCacheStale("ops-customer:");
          }}
        />
      }
    />
  );
}

export function OpsCustomers() {
  const { locale, copy } = useOpsLocale();
  const router = useLocalizedRouter();
  const scope = useProject();
  const project = scope === "starpay" || scope === "bitz" ? scope : null;
  const filters = useMemo(() => getFilterCopy(locale), [locale]);
  const list = useOpsTableQuery(["active", "frozen", "blocked"]);
  const { page, status, period, setPage, setStatus, setPeriod } = list;
  const [openMenu, setOpenMenu] = useState<"period" | "status" | null>(null);
  const days = periodMaxDays(period) ?? 0;
  const customersKey = project ? opsCustomersKey(project, page, list.q, status, period) : null;
  const refreshMs = useOpsFallbackRefreshMs();
  const query = useCachedQuery(
    customersKey,
    () =>
      fetchOpsCustomers(project as OpsProject, {
        limit: TABLE_PAGE_SIZE,
        offset: (page - 1) * TABLE_PAGE_SIZE,
        q: list.q,
        status: status === "all" ? "" : status,
        days,
      }),
    { bypassStoreGate: true, refreshMs, staleMs: OPS_CUSTOMERS_STALE_MS },
  );
  const shownCustomers = query.queryKey === customersKey ? query.data : undefined;

  const periodOptions = useMemo(
    () => PERIOD_ORDER.map((value) => ({ value, label: filters.periods[value] })),
    [filters.periods],
  );
  const statusOptions = useMemo(
    () => [
      { value: "all", label: copy.pager.statusAll },
      { value: "active", label: copy.customers.active },
      { value: "frozen", label: copy.customers.frozen },
      { value: "blocked", label: copy.customers.blocked },
    ],
    [copy.customers.active, copy.customers.blocked, copy.customers.frozen, copy.pager.statusAll],
  );

  const total = shownCustomers?.total ?? 0;
  const pageCount = shownCustomers ? Math.max(1, Math.ceil(total / TABLE_PAGE_SIZE) || 1) : page;
  const paged = {
    page,
    pageCount,
    total,
    from: total === 0 ? 0 : (page - 1) * TABLE_PAGE_SIZE + 1,
    to: Math.min(page * TABLE_PAGE_SIZE, total),
    items: shownCustomers?.items ?? [],
  };

  useEffect(() => {
    if (!shownCustomers) return;
    const count = Math.max(1, Math.ceil((shownCustomers.total || 0) / TABLE_PAGE_SIZE) || 1);
    if (page > count) setPage(count);
  }, [page, setPage, shownCustomers]);

  const neighborCount = shownCustomers ? Math.max(1, Math.ceil((shownCustomers.total || 0) / TABLE_PAGE_SIZE) || 1) : 0;
  const prefetched = usePrefetchAttempts(customersKey);
  useEffect(() => {
    if (!project || !neighborCount) return;
    prefetchNeighborPages(
      page,
      neighborCount,
      (target) => opsCustomersKey(project, target, list.q, status, period),
      (target) =>
        fetchOpsCustomers(project, {
          limit: TABLE_PAGE_SIZE,
          offset: (target - 1) * TABLE_PAGE_SIZE,
          q: list.q,
          status: status === "all" ? "" : status,
          days,
        }),
      prefetched,
    );
  }, [days, list.q, neighborCount, page, period, prefetched, project, status]);

  if (!project) return <p className="text-sm text-muted">{copy.forbidden}</p>;
  if (query.error && !shownCustomers) return <QueryError error={query.error} onRetry={() => query.reload()} />;
  if (!shownCustomers) return <TableRowsSkeleton columns={5} label={copy.customers.title} />;

  const statusButtonLabel =
    status === "all"
      ? `${filters.statusPrefix}${copy.pager.statusAll}`
      : `${filters.statusPrefix}${copy.customers[status as "active" | "frozen" | "blocked"]}`;

  return (
    <div className="flex flex-col gap-4">
      <DashboardToolbar
        search={
          <DashboardToolbarSearch
            value={list.draft}
            onChange={list.setDraft}
            onSubmit={list.commitSearch}
            placeholder={copy.customers.search}
          />
        }
        filters={
          <>
            <FilterMenu
              label={filters.periods[period]}
              sheetTitle={filters.sheetPeriod}
              value={period}
              options={periodOptions}
              open={openMenu === "period"}
              onOpenChange={(next) => setOpenMenu(next ? "period" : null)}
              onChange={(value) => setPeriod(value as PeriodKey)}
              icon={<Calendar className="h-4 w-4" strokeWidth={1.75} aria-hidden />}
            />
            <FilterMenu
              label={statusButtonLabel}
              sheetTitle={filters.sheetStatus}
              value={status}
              options={statusOptions}
              open={openMenu === "status"}
              onOpenChange={(next) => setOpenMenu(next ? "status" : null)}
              onChange={setStatus}
            />
          </>
        }
      />
      {paged.total === 0 ? (
        <TableEmptyState icon={Users} title={copy.customers.empty} description={copy.customers.search} />
      ) : (
        <>
          <MobileTableCardList>
            {paged.items.map((customer) => {
              const name = `${customer.first_name} ${customer.last_name}`.trim() || "—";
              return (
                <MobileTableCard
                  key={customer.id}
                  title={name}
                  onClick={() => router.push(`/p/${project}/customers/${customer.id}`)}
                >
                  <MobileTableDetailRow
                    label={copy.columns.username}
                    value={customer.username && isTelegramHandle(customer.username) ? <TelegramUserLink username={customer.username} /> : "—"}
                  />
                  <MobileTableDetailRow
                    label={copy.columns.orders}
                    value={<span className="tabular-nums">{customer.orders_count}</span>}
                  />
                  <MobileTableDetailRow
                    label={copy.columns.activity}
                    value={<ActivityBadge online={Boolean(customer.online)} copy={copy} />}
                  />
                  <MobileTableDetailRow
                    label={copy.columns.status}
                    value={
                      <OpsStatusBadge
                        status={clientStatus(customer)}
                        label={copy.customers[clientStatus(customer)]}
                      />
                    }
                  />
                </MobileTableCard>
              );
            })}
          </MobileTableCardList>
          <section className="hidden overflow-hidden rounded-2xl bg-surface lg:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[40rem] table-fixed border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs font-medium text-muted">
                    <th className="h-14 w-56 pl-4 pr-3 align-middle font-medium">{copy.columns.client}</th>
                    <th className="h-14 pr-3 align-middle font-medium">{copy.columns.username}</th>
                    <th className="h-14 pr-3 align-middle font-medium">{copy.columns.orders}</th>
                    <th className="h-14 pr-3 align-middle font-medium">{copy.columns.activity}</th>
                    <th className="h-14 pr-4 align-middle font-medium">{copy.columns.status}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paged.items.map((customer) => (
                    <tr
                      key={customer.id}
                      className="cursor-pointer align-middle transition-colors hover:bg-inset/40"
                      onClick={() => router.push(`/p/${project}/customers/${customer.id}`)}
                    >
                      <td className="w-56 max-w-56 overflow-hidden py-5 pl-4 pr-3 text-sm font-medium text-ink">
                        <ClientIdentity first={customer.first_name} last={customer.last_name} photo={customer.photo} />
                      </td>
                      <td className="py-5 pr-3 text-sm">
                        {customer.username && isTelegramHandle(customer.username) ? (
                          <TelegramUserLink username={customer.username} />
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-5 pr-3 text-sm tabular-nums">{customer.orders_count}</td>
                      <td className="py-5 pr-3">
                        <ActivityBadge online={Boolean(customer.online)} copy={copy} />
                      </td>
                      <td className="py-5 pr-4">
                        <OpsStatusBadge
                          status={clientStatus(customer)}
                          label={copy.customers[clientStatus(customer)]}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
      <TablePagination
        page={paged.page}
        pageCount={paged.pageCount}
        total={paged.total}
        showing={formatShowingLabel(copy.pager.showing, copy.pager.showingTotal, paged)}
        onPageChange={setPage}
      />
    </div>
  );
}

function OpsOrderHistory({
  orders,
  project,
  locale,
  copy,
  onOpen,
  page,
  pageCount,
  total,
  showing,
  onPageChange,
}: {
  orders: Array<OrderListItem & { assetSymbol?: string; counterparty?: string; amountFiat?: string; fiatCurrency?: string; rawStatus?: string; lineLabel?: string }>;
  project: OpsProject;
  locale: string;
  copy: OpsCopy;
  onOpen: (order: OrderListItem) => void;
  page: number;
  pageCount: number;
  total: number;
  showing: string;
  onPageChange: (page: number) => void;
}) {
  const partyLabel = project === "bitz" ? copy.columns.destination : copy.columns.counterparty;
  const typeLabel = project === "bitz" ? copy.columns.coin : copy.columns.type;
  return (
    <>
      <MobileTableCardList tone="inset">
        {orders.map((order) => {
          const symbol = order.assetSymbol || "";
          const typeText = project === "bitz" ? symbol.trim().toUpperCase() || "GRAM" : order.lineLabel || symbol || "—";
          return (
            <MobileTableCard key={order.id} title={order.number} onClick={() => onOpen(order)}>
              <MobileTableDetailRow label={typeLabel} value={<TypeBadge symbol={symbol} label={typeText} />} />
              <MobileTableDetailRow
                label={copy.columns.amount}
                value={<span className="font-semibold tabular-nums">{formatMoney(order.amountFiat || order.total, order.fiatCurrency || "UZS", locale)}</span>}
              />
              <MobileTableDetailRow
                label={partyLabel}
                value={<PartyValue value={order.counterparty || "—"} copyLabel={copy.copied} />}
              />
              <MobileTableDetailRow label={copy.columns.status} value={<OrderStatus status={order.rawStatus || order.status} copy={copy} />} />
              <MobileTableDetailRow label={copy.columns.date} value={formatWhen(order.created_at, locale)} />
            </MobileTableCard>
          );
        })}
      </MobileTableCardList>
      <div className="-mx-4 hidden overflow-x-auto sm:-mx-5 lg:block">
        <table className="w-full min-w-[48rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs font-medium text-muted">
              <th className="h-14 pl-4 pr-3 align-middle font-medium sm:pl-5">{copy.columns.number}</th>
              <th className="h-14 pr-3 align-middle font-medium">{typeLabel}</th>
              <th className="h-14 pr-3 align-middle font-medium">{copy.columns.amount}</th>
              <th className="h-14 pr-3 align-middle font-medium">{partyLabel}</th>
              <th className="h-14 pr-3 align-middle font-medium">{copy.columns.status}</th>
              <th className="h-14 pr-4 align-middle font-medium sm:pr-5">{copy.columns.date}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {orders.map((order) => {
              const symbol = order.assetSymbol || "";
              const typeText = project === "bitz" ? symbol.trim().toUpperCase() || "GRAM" : order.lineLabel || symbol || "—";
              return (
                <tr
                  key={order.id}
                  className="cursor-pointer align-middle transition-colors hover:bg-inset/40"
                  onClick={() => onOpen(order)}
                >
                  <td className="py-5 pl-4 pr-3 text-xs font-semibold tabular-nums text-ink sm:pl-5 sm:text-sm">{order.number}</td>
                  <td className="py-5 pr-3">
                    <TypeBadge symbol={symbol} label={typeText} />
                  </td>
                  <td className="py-5 pr-3 text-xs font-semibold tabular-nums text-ink sm:text-sm">
                    {formatMoney(order.amountFiat || order.total, order.fiatCurrency || "UZS", locale)}
                  </td>
                  <td className="max-w-40 overflow-hidden py-5 pr-3 text-sm text-muted">
                    <PartyValue value={order.counterparty || "—"} copyLabel={copy.copied} />
                  </td>
                  <td className="py-5 pr-3">
                    <OrderStatus status={order.rawStatus || order.status} copy={copy} />
                  </td>
                  <td className="py-5 pr-4 text-xs text-muted sm:pr-5 sm:text-sm">{formatWhen(order.created_at, locale)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <TablePagination
        page={page}
        pageCount={pageCount}
        total={total}
        showing={showing}
        onPageChange={onPageChange}
        controlsTone="inset"
      />
    </>
  );
}

export function OpsCustomerDetail({ customerId }: { customerId: string }) {
  const { locale, copy } = useOpsLocale();
  const scope = useProject();
  const router = useLocalizedRouter();
  const project = scope === "starpay" || scope === "bitz" ? scope : null;
  const refreshMs = useOpsFallbackRefreshMs();
  const query = useCachedQuery(
    project ? `ops-customer:v7:${project}:${customerId}` : null,
    () => fetchOpsCustomer(project as OpsProject, customerId),
    { bypassStoreGate: true, refreshMs, staleMs: 10_000 },
  );
  const orders = useCachedQuery(
    project ? `ops-customer-orders:v1:${project}:${customerId}` : null,
    () =>
      fetchOpsOrders(project as OpsProject, {
        limit: 100,
        offset: 0,
        q: "",
        clientId: Number(customerId),
      }),
    { bypassStoreGate: true, refreshMs, staleMs: 5_000 },
  );
  const customer = query.data ?? null;
  const rows = (orders.data?.items ?? []).filter((item) => String(item.client_id) === customerId);

  if (!project) return <p className="text-sm text-muted">{copy.forbidden}</p>;
  if (query.error && !query.data) return <QueryError error={query.error} onRetry={() => query.reload()} />;
  if (orders.error && !orders.data) return <QueryError error={orders.error} onRetry={() => orders.reload()} />;
  if (!customer || !orders.data) return <div className="storebox-skeleton h-48 rounded-2xl" />;

  return (
    <CustomerEditView
      copy={getCustomerEditCopy(locale)}
      customerId={customer.id}
      locale={locale}
      preset={opsCustomerToStore(customer)}
      presetOrders={rows.map((item) => opsOrderToListItem(item, project, copy))}
      presetActivity={customer.activity ?? []}
      presetSessions={customer.sessions ?? []}
      opsStatuses={ORDER_STATUSES.map((value) => ({ value, label: statusLabel(copy, value) }))}
      readOnly
      usernameValue={
        customer.username && isTelegramHandle(customer.username) ? (
          <TelegramUserLink username={customer.username} />
        ) : (
          "—"
        )
      }
      activityLabel={copy.columns.activity}
      activityValue={<ActivityBadge online={Boolean(customer.online)} copy={copy} />}
      renderOrders={(state) => (
        <OpsOrderHistory
          orders={state.orders}
          project={project}
          locale={locale}
          copy={copy}
          onOpen={state.onOpen}
          page={state.page}
          pageCount={state.pageCount}
          total={state.total}
          showing={state.showing}
          onPageChange={state.onPageChange}
        />
      )}
      onOpenOrder={(item) => {
        const match = rows.find((row) => row.number === item.id);
        if (match) router.push(`/p/${project}/orders/${match.id}`);
      }}
    />
  );
}
