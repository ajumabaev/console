import { apiFetch } from "@/lib/api-client";
import { peekQueryCache, writeQueryCache } from "@/lib/query-cache";
import type {
  OpsAction,
  OpsCustomer,
  OpsCustomerList,
  OpsDebtInvoice,
  OpsOrder,
  OpsOrderList,
  OpsProject,
  OpsStats,
} from "@/types/ops";

/** Browser SSE path. Cookie auth only — no StarPay token in JS. */
export const OPS_EVENTS_PATH = "/api/ops/events";
export const OPS_EVENTS_FALLBACK_MS = 60_000;
export const OPS_EVENTS_BUSY = "OPS_EVENTS_BUSY";

/** One SSE leader per browser profile. Channel and lock names are the bus contract. */
export const OPS_EVENTS_CHANNEL = "console-ops-events";
export const OPS_EVENTS_LEADER_KEY = "console-ops-events-leader";
export const OPS_EVENTS_HEARTBEAT_MS = 1_000;
export const OPS_EVENTS_STALE_MS = 3_000;

export const OPS_ORDER_QUERY_PREFIXES = [
  "ops-orders:",
  "ops-order:",
  "ops-stats:",
  "ops-customer-orders:",
] as const;

export const OPS_CUSTOMER_QUERY_PREFIXES = ["ops-customers:", "ops-customer:"] as const;

export type OpsEventsLeaderLock = {
  tab_id: string;
  ts: number;
  live: boolean;
};

export type OpsEventsInvalidateReason =
  | "ops.order_changed"
  | "ops.customer_changed"
  | "reconnect";

export type OpsEventsHelloMessage = {
  type: "hello";
  tab_id: string;
  ts: number;
};

export type OpsEventsLeaderMessage = {
  type: "leader";
  tab_id: string;
  ts: number;
  live: boolean;
};

export type OpsEventsLiveMessage = {
  type: "live";
  tab_id: string;
  live: boolean;
};

export type OpsEventsInvalidateMessage = {
  type: "invalidate";
  tab_id: string;
  reason: OpsEventsInvalidateReason;
  prefixes: string[];
};

export type OpsEventsByeMessage = {
  type: "bye";
  tab_id: string;
};

export type OpsEventsBusMessage =
  | OpsEventsHelloMessage
  | OpsEventsLeaderMessage
  | OpsEventsLiveMessage
  | OpsEventsInvalidateMessage
  | OpsEventsByeMessage;

export function opsEventsPrefixesForReason(
  reason: OpsEventsInvalidateReason,
): readonly (readonly string[])[] {
  if (reason === "ops.order_changed") return [OPS_ORDER_QUERY_PREFIXES];
  if (reason === "ops.customer_changed") return [OPS_CUSTOMER_QUERY_PREFIXES];
  return [OPS_ORDER_QUERY_PREFIXES, OPS_CUSTOMER_QUERY_PREFIXES];
}

export type OpsOrderChangedEvent = {
  event: "ops.order_changed";
  data: { order_id: string; status: string };
  created_at: string;
};

export type OpsCustomerChangedEvent = {
  event: "ops.customer_changed";
  data: { customer_id: number };
  created_at: string;
};

export type OpsDomainEvent = OpsOrderChangedEvent | OpsCustomerChangedEvent;

export type OpsSseConnected = {
  ok: true;
  retry_ms: number;
};

export type OpsSseReconnect = {
  ok: true;
  reason: string;
};

export type OpsSseError = {
  ok: false;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isInvalidateReason(value: unknown): value is OpsEventsInvalidateReason {
  return (
    value === "ops.order_changed" ||
    value === "ops.customer_changed" ||
    value === "reconnect"
  );
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/** Parse the shared leader lock. Unknown shapes are ignored. */
export function parseOpsEventsLeaderLock(raw: string | null): OpsEventsLeaderLock | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  if (typeof parsed.tab_id !== "string" || parsed.tab_id.length === 0) return null;
  if (typeof parsed.ts !== "number" || !Number.isFinite(parsed.ts)) return null;
  if (typeof parsed.live !== "boolean") return null;
  return { tab_id: parsed.tab_id, ts: parsed.ts, live: parsed.live };
}

/** Parse a same-profile ops bus frame. Tokens, cookies, and payloads are rejected by omission. */
export function parseOpsEventsBusMessage(raw: unknown): OpsEventsBusMessage | null {
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      return null;
    }
  }
  if (!isRecord(parsed) || typeof parsed.type !== "string" || typeof parsed.tab_id !== "string") {
    return null;
  }
  if (parsed.tab_id.length === 0) return null;

  if (parsed.type === "hello") {
    if (typeof parsed.ts !== "number" || !Number.isFinite(parsed.ts)) return null;
    return { type: "hello", tab_id: parsed.tab_id, ts: parsed.ts };
  }

  if (parsed.type === "leader") {
    if (typeof parsed.ts !== "number" || !Number.isFinite(parsed.ts)) return null;
    if (typeof parsed.live !== "boolean") return null;
    return { type: "leader", tab_id: parsed.tab_id, ts: parsed.ts, live: parsed.live };
  }

  if (parsed.type === "live") {
    if (typeof parsed.live !== "boolean") return null;
    return { type: "live", tab_id: parsed.tab_id, live: parsed.live };
  }

  if (parsed.type === "invalidate") {
    if (!isInvalidateReason(parsed.reason) || !isStringArray(parsed.prefixes)) return null;
    return {
      type: "invalidate",
      tab_id: parsed.tab_id,
      reason: parsed.reason,
      prefixes: parsed.prefixes,
    };
  }

  if (parsed.type === "bye") {
    return { type: "bye", tab_id: parsed.tab_id };
  }

  return null;
}

/** Parse a StarPay/Console unnamed `data:` ops frame. Unknown events are ignored. */
export function parseOpsSseData(raw: string): OpsDomainEvent | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  if (typeof parsed.event !== "string" || typeof parsed.created_at !== "string") return null;
  if (!isRecord(parsed.data)) return null;

  if (parsed.event === "ops.order_changed") {
    if (typeof parsed.data.order_id !== "string" || typeof parsed.data.status !== "string") {
      return null;
    }
    return {
      event: "ops.order_changed",
      data: { order_id: parsed.data.order_id, status: parsed.data.status },
      created_at: parsed.created_at,
    };
  }

  if (parsed.event === "ops.customer_changed") {
    if (typeof parsed.data.customer_id !== "number" || !Number.isInteger(parsed.data.customer_id)) {
      return null;
    }
    return {
      event: "ops.customer_changed",
      data: { customer_id: parsed.data.customer_id },
      created_at: parsed.created_at,
    };
  }

  return null;
}

function query(params: { limit: number; offset: number; q: string; status?: string; days?: number; clientId?: number }): string {
  const search = new URLSearchParams({
    limit: String(params.limit),
    offset: String(params.offset),
    q: params.q,
  });
  if (params.status) search.set("status", params.status);
  if (params.days && params.days > 0) search.set("days", String(params.days));
  if (params.clientId) search.set("client_id", String(params.clientId));
  return `?${search.toString()}`;
}

export function fetchOpsStats(project: OpsProject | "all"): Promise<OpsStats> {
  return apiFetch<OpsStats>(`/api/ops/${project}/stats`);
}

export function payOpsDebt(): Promise<OpsDebtInvoice> {
  return apiFetch<OpsDebtInvoice>("/api/ops/debt/pay", { method: "POST", body: {} });
}

export function fetchOpsOrders(
  project: OpsProject,
  params: { limit: number; offset: number; q: string; status?: string; days?: number; clientId?: number },
): Promise<OpsOrderList> {
  return apiFetch<OpsOrderList>(`/api/ops/${project}/orders${query(params)}`);
}

export function fetchOpsOrder(project: OpsProject, orderId: string): Promise<OpsOrder> {
  return apiFetch<OpsOrder>(`/api/ops/${project}/orders/${orderId}`);
}

export function postOpsOrderAction(
  project: OpsProject,
  orderId: string,
  action: OpsAction,
  reason = "",
): Promise<OpsOrder> {
  return apiFetch<OpsOrder>(`/api/ops/${project}/orders/${orderId}/${action}`, {
    method: "POST",
    body: action === "freeze" ? { reason } : {},
  });
}

export function fetchOpsCustomers(
  project: OpsProject,
  params: { limit: number; offset: number; q: string; status?: string; days?: number },
): Promise<OpsCustomerList> {
  return apiFetch<OpsCustomerList>(`/api/ops/${project}/customers${query(params)}`);
}

export function fetchOpsCustomer(project: OpsProject, customerId: string): Promise<OpsCustomer> {
  return apiFetch<OpsCustomer>(`/api/ops/${project}/customers/${customerId}`);
}

export type OpsSettingsAccount = {
  id: string;
  phone: string;
  roles: Array<"fragment" | "payment">;
  authorized: boolean;
  fragment_active?: boolean | null;
  payment_active?: boolean | null;
};

export type OpsSettingsCard = {
  id: string;
  card_number: string;
  holder_first_name: string;
  holder_last_name: string;
  last4: string;
  brand: "humo" | "uzcard";
};

export type OpsSettingsWallet = { id: string; version: string; address: string };

export type OpsSettings = {
  cards: OpsSettingsCard[];
  notify_telegram: string;
  notify_telegram_id: number | null;
  wallets: OpsSettingsWallet[];
  accounts: OpsSettingsAccount[];
};

export type OpsBotCard = {
  project: "starpay" | "bitz";
  username: string;
  first_name: string;
  last_name: string;
  photo: string;
};

export const OPS_SETTINGS_KEY = "ops-settings:v2";
export const OPS_BOTS_KEY = "ops-bots:v1";

export function fetchOpsBots(): Promise<{ bots: OpsBotCard[] }> {
  return apiFetch<{ bots: OpsBotCard[] }>("/api/ops/bots");
}

export function fetchOpsSettings(): Promise<OpsSettings> {
  return apiFetch<OpsSettings>("/api/ops/settings");
}

export function rememberOpsSettings(data: OpsSettings): void {
  writeQueryCache(OPS_SETTINGS_KEY, data);
}

export function patchRememberedOpsSettings(patch: Partial<OpsSettings>): void {
  const current = peekQueryCache<OpsSettings>(OPS_SETTINGS_KEY);
  if (!current) return;
  writeQueryCache(OPS_SETTINGS_KEY, { ...current, ...patch });
}

export function addOpsCard(payload: {
  card_number: string;
  holder_first_name: string;
  holder_last_name: string;
  brand: "humo" | "uzcard";
}): Promise<{ cards: OpsSettingsCard[] }> {
  return apiFetch("/api/ops/settings/cards", { method: "POST", body: payload });
}

export function removeOpsCard(id: string): Promise<{ cards: OpsSettingsCard[] }> {
  return apiFetch("/api/ops/settings/cards/remove", { method: "POST", body: { id } });
}

export function saveOpsNotify(notify_telegram: string): Promise<{
  notify_telegram: string;
  notify_telegram_id: number | null;
}> {
  return apiFetch("/api/ops/settings/notify", { method: "POST", body: { notify_telegram } });
}

export function checkOpsNotify(notify_telegram: string): Promise<{
  notify_telegram: string;
  notify_telegram_id: number | null;
}> {
  return apiFetch("/api/ops/settings/notify/check", { method: "POST", body: { notify_telegram } });
}

export function addOpsWallet(wallet: {
  mnemonic: string;
  version: string;
  address: string;
}): Promise<{ wallets: OpsSettingsWallet[] }> {
  return apiFetch("/api/ops/settings/wallets", { method: "POST", body: wallet });
}

export function removeOpsWallet(id: string): Promise<{ wallets: OpsSettingsWallet[] }> {
  return apiFetch("/api/ops/settings/wallets/remove", { method: "POST", body: { id } });
}

export function saveOpsAccounts(accounts: OpsSettingsAccount[]): Promise<{ accounts: OpsSettingsAccount[] }> {
  return apiFetch("/api/ops/settings/accounts", { method: "POST", body: { accounts } });
}

export function removeOpsAccount(id: string): Promise<{ accounts: OpsSettingsAccount[] }> {
  return apiFetch("/api/ops/settings/telegram/remove", { method: "POST", body: { id } });
}

export function opsTelegramCode(
  phone: string,
  roles: OpsSettingsAccount["roles"],
): Promise<{ id: string; already_authorized?: boolean }> {
  return apiFetch("/api/ops/settings/telegram/code", { method: "POST", body: { phone, roles } });
}

export function opsTelegramConfirm(
  phone: string,
  code: string,
  roles: OpsSettingsAccount["roles"],
): Promise<{ password_required: boolean; authorized: boolean; id: string }> {
  return apiFetch("/api/ops/settings/telegram/confirm", { method: "POST", body: { phone, code, roles } });
}

export function opsTelegramPassword(
  phone: string,
  password: string,
  roles: OpsSettingsAccount["roles"],
): Promise<{ authorized: boolean; id: string }> {
  return apiFetch("/api/ops/settings/telegram/password", { method: "POST", body: { phone, password, roles } });
}

export function opsTelegramCheck(id: string): Promise<{
  authorized: boolean;
  fragment_active?: boolean | null;
  payment_active?: boolean | null;
}> {
  return apiFetch("/api/ops/settings/telegram/check", { method: "POST", body: { id } });
}

export function opsTelegramLogout(id: string): Promise<{ authorized: boolean }> {
  return apiFetch("/api/ops/settings/telegram/logout", { method: "POST", body: { id } });
}

export type OpsAccountStatus = {
  authorized: boolean;
  fragment_active?: boolean | null;
  payment_active?: boolean | null;
};

export function opsFragmentLogin(id: string): Promise<OpsAccountStatus> {
  return apiFetch("/api/ops/settings/telegram/fragment/login", { method: "POST", body: { id } });
}

export function opsFragmentCheck(id: string): Promise<OpsAccountStatus> {
  return apiFetch("/api/ops/settings/telegram/fragment/check", { method: "POST", body: { id } });
}

export function opsFragmentLogout(id: string): Promise<OpsAccountStatus> {
  return apiFetch("/api/ops/settings/telegram/fragment/logout", { method: "POST", body: { id } });
}

export function opsMonitor(id: string, enabled: boolean): Promise<OpsAccountStatus> {
  return apiFetch("/api/ops/settings/telegram/monitor", { method: "POST", body: { id, enabled } });
}
