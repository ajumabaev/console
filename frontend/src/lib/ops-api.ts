import { apiFetch } from "@/lib/api-client";
import { peekQueryCache, writeQueryCache } from "@/lib/query-cache";
import type {
  OpsAction,
  OpsCustomer,
  OpsCustomerList,
  OpsOrder,
  OpsOrderList,
  OpsProject,
  OpsStats,
} from "@/types/ops";

/** Browser SSE path. Cookie auth only — no StarPay token in JS. */
export const OPS_EVENTS_PATH = "/api/ops/events";
export const OPS_EVENTS_FALLBACK_MS = 60_000;
export const OPS_EVENTS_BUSY = "OPS_EVENTS_BUSY";

export const OPS_ORDER_QUERY_PREFIXES = [
  "ops-orders:",
  "ops-order:",
  "ops-stats:",
  "ops-customer-orders:",
] as const;

export const OPS_CUSTOMER_QUERY_PREFIXES = ["ops-customers:", "ops-customer:"] as const;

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

export type OpsSettings = {
  payment: {
    card_number: string;
    holder_first_name: string;
    holder_last_name: string;
    last4: string;
  } | null;
  notify_telegram: string;
  notify_telegram_id: number | null;
  wallet: { mnemonic?: string; version: string; address: string } | null;
  accounts: OpsSettingsAccount[];
};

export type OpsBotCard = {
  project: "starpay" | "bitz";
  username: string;
  first_name: string;
  last_name: string;
  photo: string;
};

export const OPS_SETTINGS_KEY = "ops-settings:v1";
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

export function saveOpsPayment(payload: {
  card_number: string;
  holder_first_name: string;
  holder_last_name: string;
}): Promise<OpsSettings> {
  return apiFetch<OpsSettings>("/api/ops/settings/payment", { method: "POST", body: payload });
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

export function saveOpsWallet(wallet: { mnemonic: string; version: string; address: string } | null): Promise<{
  wallet: OpsSettings["wallet"];
}> {
  return apiFetch("/api/ops/settings/wallet", {
    method: "POST",
    body: wallet ? wallet : { clear: true, mnemonic: "", version: "", address: "" },
  });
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
