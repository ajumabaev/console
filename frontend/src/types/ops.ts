/** Ops panel contract. Money is a decimal string. Dates are ISO-8601. */

export type OpsProject = "starpay" | "bitz";

export type OpsDebtInvoice = {
  amount_to_pay: string;
  currency: string;
  card_number: string;
  holder_name: string;
  expires_at: string | null;
};

/** The signed-in partner's own figures only. */
export type OpsStats = {
  orders_today: number;
  completed_today: number;
  in_progress: number;
  revenue_today: string;
  revenue_currency: string;
  commission: { default: string; stars: string; premium: string; gifts: string };
  debt: { accrued: string; paid: string; due: string; currency: string; pending: OpsDebtInvoice | null };
  /** True when StarPay refuses to send client profiles to this panel. */
  clients_hidden?: boolean;
};

export type OpsOrder = {
  id: string;
  number: number;
  status: string;
  amount_fiat: string;
  fiat_currency: string;
  asset_symbol: string;
  amount_crypto: string;
  counterparty: string;
  client_id: number;
  client_name: string;
  client_first_name?: string;
  client_last_name?: string;
  client_photo?: string;
  client_username: string;
  created_at: string | null;
  updated_at: string | null;
  paid_at?: string | null;
  completed_at?: string | null;
  failed_at?: string | null;
  failure_reason?: string;
  freeze_reason?: string;
  freeze_code?: string;
  can_unfreeze?: boolean;
  /** Fiat discount for the whole order. Decimal string, detail only. */
  discount_fiat?: string | null;
  /** Gift purchase. Detail only. Quantity is how many gifts were received. */
  gift?: { title: string; photo: string; quantity: string } | null;
};

export type OpsOrderList = {
  items: OpsOrder[];
  total: number;
};

export type OpsCustomer = {
  id: number;
  telegram_id: number | null;
  username: string;
  first_name: string;
  last_name: string;
  photo?: string;
  is_blocked: boolean;
  is_frozen?: boolean;
  created_at: string | null;
  orders_count?: number;
  spent?: string;
  spent_currency?: string;
  last_order_at?: string | null;
  last_seen_at?: string | null;
  online: boolean;
  phone?: string | null;
  device?: string | null;
  location?: string | null;
  activity?: OpsCustomerActivity[];
  sessions?: OpsCustomerSession[];
};

export type OpsCustomerActivity = {
  id: number;
  kind:
    | "order_created"
    | "order_viewed"
    | "product_viewed"
    | "checkout"
    | "login"
    | "category_viewed"
    | "page_viewed";
  detail: string;
  created_at: string;
};

export type OpsCustomerSession = {
  id: number;
  client_session_id: string;
  device_label: string;
  device_type: string;
  ip_address: string;
  location: string;
  started_at: string;
  last_active_at: string;
  ended_at: string | null;
  active: boolean;
};

export type OpsCustomerList = {
  items: OpsCustomer[];
  total: number;
};

export type OpsAction = "process" | "complete" | "freeze" | "unfreeze";
