import { apiFetch } from "@/market/lib/api";
import type { Order } from "@/market/lib/orders";
import type { PaymentMethodId } from "@/market/lib/payment-methods";

export type ShippingAddress = {
  full_name: string;
  phone: string;
  email?: string;
  country: string;
  city: string;
  line1: string;
  line2?: string;
  postal_code?: string;
  delivery_method?: string;
  region_code?: string;
  region_name?: string;
  city_code?: string;
  city_name?: string;
  district_code?: string;
  district_name?: string;
  branch_code?: string;
  branch_name?: string;
  branch_address?: string;
};

export type CheckoutPaymentSession = {
  payment_id: string;
  pay_url: string;
  order_id?: string;
  already_paid?: boolean;
  amount?: string;
  currency?: string;
};

export type PaymentStatus = {
  id: string;
  status: string;
  amount: string;
  currency: string;
  order_id: string;
  pay_url: string;
  method: string;
};

/** @deprecated Storefront uses startCheckoutPayment — Order is created after pay. */
export async function placeOrder(payload: {
  idempotency_key: string;
  currency: string;
  shipping: ShippingAddress;
}): Promise<Order> {
  return apiFetch<Order>("/checkout", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/** Create payment session + inPAY invoice. Order appears only after settlement. */
export async function startCheckoutPayment(payload: {
  idempotency_key: string;
  currency: string;
  shipping: ShippingAddress;
  method: PaymentMethodId;
}): Promise<CheckoutPaymentSession> {
  return apiFetch<CheckoutPaymentSession>("/checkout/pay", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchPayment(paymentId: string): Promise<PaymentStatus> {
  return apiFetch<PaymentStatus>(`/payments/${encodeURIComponent(paymentId)}`);
}
