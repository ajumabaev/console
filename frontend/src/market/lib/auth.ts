import { apiFetch, ClientApiError } from "@/market/lib/api";

export type CustomerAccessStatus = "active" | "frozen" | "blocked";

export type AuthUser = {
  id: number;
  email: string;
  locale: string;
  timezone: string;
  preferred_currency: string;
  display_name: string;
  phone: string;
  phone_verified: boolean;
  has_password: boolean;
  email_verified: boolean;
  telegram_id?: number | null;
  telegram_username?: string;
  telegram_first_name?: string;
  telegram_last_name?: string;
  access_status?: CustomerAccessStatus;
  is_frozen?: boolean;
  is_blocked?: boolean;
};

export function customerCanShop(user: AuthUser | null | undefined): boolean {
  if (!user?.id) return true;
  const status = user.access_status;
  if (status === "frozen" || status === "blocked") return false;
  if (user.is_frozen || user.is_blocked) return false;
  return true;
}

type AuthResponse = { user: AuthUser };

export async function fetchMe(): Promise<AuthUser | null> {
  // Guest → {user:null}; Telegram → {user:{...}}. Do not call dashboard /auth/refresh on null.
  try {
    const first = await apiFetch<{ user: AuthUser | null }>("/me", { skipAuthRefresh: true });
    if (first?.user?.id) return first.user;
    return null;
  } catch (error) {
    if (error instanceof ClientApiError && error.code === "CUSTOMER_BLOCKED") {
      throw error;
    }
    const err = error as { status?: number; code?: string };
    if (err?.status === 401 || err?.status === 404 || err?.code === "AUTH_REQUIRED") {
      return null;
    }
    throw error;
  }
}

export async function updateMe(payload: {
  display_name?: string;
  phone?: string;
  timezone?: string;
  preferred_currency?: string;
  locale?: string;
}): Promise<AuthUser> {
  return apiFetch<AuthUser>("/me", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function loginWithEmail(email: string, password: string): Promise<AuthUser> {
  const data = await apiFetch<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  return data.user;
}

export async function registerWithEmail(
  email: string,
  password: string,
  locale: string,
  displayName = "",
): Promise<AuthUser> {
  const data = await apiFetch<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password, display_name: displayName, locale }),
  });
  return data.user;
}

export async function requestRegister(payload: {
  email?: string;
  phone?: string;
  locale: string;
}): Promise<void> {
  await apiFetch<{ ok: boolean }>("/auth/register/request", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function verifyRegister(payload: {
  email?: string;
  phone?: string;
  code: string;
  locale: string;
}): Promise<string> {
  const data = await apiFetch<{ ok: boolean; registration_token: string }>("/auth/register/verify", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.registration_token;
}

export async function completeRegister(payload: {
  registration_token: string;
  password: string;
  display_name: string;
  locale: string;
}): Promise<AuthUser> {
  const data = await apiFetch<AuthResponse>("/auth/register/complete", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.user;
}

export async function loginWithGoogle(idToken: string, locale: string): Promise<AuthUser> {
  const data = await apiFetch<AuthResponse>("/auth/google", {
    method: "POST",
    body: JSON.stringify({ id_token: idToken, locale }),
  });
  return data.user;
}

export async function loginWithApple(
  identityToken: string,
  locale: string,
  extras?: { email?: string; displayName?: string },
): Promise<AuthUser> {
  const data = await apiFetch<AuthResponse>("/auth/apple", {
    method: "POST",
    body: JSON.stringify({
      identity_token: identityToken,
      email: extras?.email || "",
      display_name: extras?.displayName || "",
      locale,
    }),
  });
  return data.user;
}

export async function requestPhoneAuth(phone: string, locale: string): Promise<void> {
  await apiFetch<{ ok: boolean }>("/auth/phone", {
    method: "POST",
    body: JSON.stringify({ phone, locale }),
  });
}

export async function confirmPhoneAuth(phone: string, code: string, locale: string): Promise<AuthUser> {
  const data = await apiFetch<AuthResponse>("/auth/phone/confirm", {
    method: "POST",
    body: JSON.stringify({ phone, code, locale }),
  });
  return data.user;
}

export async function logoutSession(): Promise<void> {
  await apiFetch<{ ok: boolean }>("/auth/logout", { method: "POST" });
}

export async function requestPasswordReset(payload: {
  email?: string;
  phone?: string;
  locale?: string;
}): Promise<void> {
  await apiFetch<{ ok: boolean }>("/auth/password-reset", {
    method: "POST",
    body: JSON.stringify({
      email: payload.email || "",
      phone: payload.phone || "",
      locale: payload.locale || null,
    }),
  });
}

export async function verifyPasswordResetCode(payload: {
  email?: string;
  phone?: string;
  code: string;
}): Promise<void> {
  await apiFetch<{ ok: boolean }>("/auth/password-reset/verify", {
    method: "POST",
    body: JSON.stringify({
      email: payload.email || "",
      phone: payload.phone || "",
      code: payload.code,
    }),
  });
}

export async function requestEmailVerification(): Promise<void> {
  await apiFetch<{ ok: boolean }>("/auth/verify-email", { method: "POST" });
}

export async function confirmEmailVerification(code: string): Promise<AuthUser> {
  const data = await apiFetch<{ ok: boolean; user: AuthUser }>("/auth/verify-email/confirm", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
  return data.user;
}

export async function requestPasswordChangeCode(payload?: {
  email?: string;
  phone?: string;
}): Promise<void> {
  await apiFetch<{ ok: boolean }>("/me/password/request", {
    method: "POST",
    body: JSON.stringify({
      email: payload?.email || "",
      phone: payload?.phone || "",
    }),
  });
}

export async function verifyPasswordChangeCode(payload: {
  code: string;
  email?: string;
  phone?: string;
}): Promise<void> {
  await apiFetch<{ ok: boolean }>("/me/password/verify", {
    method: "POST",
    body: JSON.stringify({
      code: payload.code,
      email: payload.email || "",
      phone: payload.phone || "",
    }),
  });
}

export async function changePassword(payload: {
  code: string;
  password: string;
  email?: string;
  phone?: string;
}): Promise<void> {
  await apiFetch<{ ok: boolean }>("/me/password", {
    method: "POST",
    body: JSON.stringify({
      code: payload.code,
      password: payload.password,
      email: payload.email || "",
      phone: payload.phone || "",
    }),
  });
}

export async function requestEmailLink(email: string): Promise<void> {
  await apiFetch<{ ok: boolean }>("/me/email/request", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function confirmEmailLink(code: string): Promise<AuthUser> {
  const data = await apiFetch<{ ok: boolean; user: AuthUser }>("/me/email/confirm", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
  return data.user;
}

export async function requestPhoneVerification(phone?: string): Promise<void> {
  await apiFetch<{ ok: boolean }>("/me/phone/request", {
    method: "POST",
    body: JSON.stringify({ phone: phone || null }),
  });
}

export async function confirmPhoneVerification(code: string): Promise<AuthUser> {
  const data = await apiFetch<{ ok: boolean; user: AuthUser }>("/me/phone/confirm", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
  return data.user;
}

export async function confirmPasswordReset(payload: {
  email?: string;
  phone?: string;
  code: string;
  password: string;
}): Promise<AuthUser> {
  const data = await apiFetch<AuthResponse>("/auth/password-reset/confirm", {
    method: "POST",
    body: JSON.stringify({
      email: payload.email || "",
      phone: payload.phone || "",
      code: payload.code,
      password: payload.password,
    }),
  });
  return data.user;
}
