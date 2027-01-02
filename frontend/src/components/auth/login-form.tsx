"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/password-field";
import { showToast } from "@/components/toast/toast-provider";
import type { AuthCopy } from "@/content/auth/messages";
import { ApiError, apiFetch } from "@/lib/api-client";
import {
  buildAuthSession,
  clearAuthSessionCookie,
  hrefAfterAuthSuccess,
  hrefForGateDecision,
  isDemoStatus,
  isDesignMode,
  resolveAuthNextPath,
  resolveGateDecision,
  sessionOptionsFromDemoStatus,
  syncCompanionSession,
  writeAuthSessionCookie,
  type DemoStatus,
} from "@/lib/auth-session";
import { clientToastMessage } from "@/lib/client-toast";
import { localizePath } from "@/lib/locale";
import { OPS_MOCK_LOGIN, OPS_MOCK_PASSWORD, writeOpsMockCookie } from "@/lib/ops-mock";
import { isValidUzPhone, toE164Uz } from "@/lib/phone";
import type { AuthSuccessResponse } from "@/types/api";
import type { Locale } from "@/types/landing";

type LoginFormProps = {
  copy: AuthCopy;
  locale: Locale;
  nextPath?: string | null;
  demoStatus?: string | null;
};

type FieldErrors = {
  phone?: string;
  password?: string;
};

export function LoginForm({
  copy,
  locale,
  nextPath,
  demoStatus,
}: LoginFormProps) {
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);

  const homeHref = localizePath("/all", locale);
  const successHref = resolveAuthNextPath(nextPath, locale, homeHref);
  const devMock = process.env.NODE_ENV === "development";
  const designMode = isDesignMode();
  const demo: DemoStatus | null =
    designMode && isDemoStatus(demoStatus) ? demoStatus : null;

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};

    const staffLogin = phone.trim().length > 0 && !isValidUzPhone(phone);

    if (devMock && phone.trim() === OPS_MOCK_LOGIN) {
      if (password !== OPS_MOCK_PASSWORD) next.password = copy.errors.invalidCredentials;
      return next;
    }

    if (!phone.trim()) {
      next.phone = copy.errors.loginRequired;
    }

    if (!password.trim()) {
      next.password = copy.errors.passwordRequired;
    } else if (!staffLogin && password.trim().length < 6) {
      next.password = copy.errors.passwordShort;
    }

    return next;
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fieldErrors = validate();
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    setPending(true);
    clearAuthSessionCookie();
    try {
      if (devMock && phone.trim() === OPS_MOCK_LOGIN && password === OPS_MOCK_PASSWORD) {
        writeOpsMockCookie();
        syncCompanionSession(
          buildAuthSession({ uid: "admin", phone: "admin", role: "owner" }),
        );
        showToast(copy.successLogin, "success");
        window.location.assign(localizePath("/all", locale));
        return;
      }

      if (designMode && demo) {
        writeAuthSessionCookie({
          phone: toE164Uz(phone),
          ...sessionOptionsFromDemoStatus(demo),
        });
        const decision = resolveGateDecision(
          buildAuthSession({
            phone: toE164Uz(phone),
            ...sessionOptionsFromDemoStatus(demo),
          }),
        );
        showToast(copy.successLogin, "success");
        window.location.assign(
          hrefForGateDecision(decision, locale, successHref),
        );
        return;
      }

      const loginOnce = () =>
        apiFetch<AuthSuccessResponse>("/api/auth/login", {
          method: "POST",
          body: {
            phone: isValidUzPhone(phone) ? toE164Uz(phone) : phone.trim(),
            password,
          },
          skipAuthRefresh: true,
        });

      let data: AuthSuccessResponse;
      try {
        data = await loginOnce();
      } catch (firstError) {
        // Dev docker: backend StatReloader / boot can ECONNRESET one request.
        if (
          firstError instanceof ApiError &&
          firstError.code === "NETWORK_ERROR"
        ) {
          await new Promise((resolve) => setTimeout(resolve, 600));
          data = await loginOnce();
        } else {
          throw firstError;
        }
      }

      syncCompanionSession(data.session);
      showToast(copy.successLogin, "success");
      const role = data.user.ops_role;
      const opsHome =
        !nextPath && (role === "starpay" || role === "bitz")
          ? localizePath(`/p/${role}`, locale)
          : !nextPath
            ? localizePath("/all", locale)
            : successHref;
      window.location.assign(
        hrefAfterAuthSuccess(data.session, locale, opsHome),
      );
    } catch (error) {
      showToast(
        clientToastMessage(error, copy.errors.generic, {
          INVALID_CREDENTIALS: copy.errors.invalidCredentials,
          AUTH_REQUIRED: copy.errors.invalidCredentials,
          USER_BLOCKED: copy.errors.generic,
          DASHBOARD_FORBIDDEN: copy.errors.generic,
          NETWORK_ERROR: copy.errors.generic,
        }),
        "error",
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <form
      className="space-y-4"
      method="post"
      action="#"
      onSubmit={onSubmit}
      noValidate
      autoComplete="on"
    >
      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-ink">{copy.login}</span>
        <input
          value={phone}
          autoComplete="username"
          onChange={(event) => {
            setPhone(event.target.value);
            if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
          }}
          className="min-h-11 w-full rounded-full border border-transparent bg-surface px-4 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        />
        {errors.phone ? (
          <span id="login-phone-error" className="text-sm text-danger">
            {errors.phone}
          </span>
        ) : null}
      </label>

      <div className="space-y-1.5">
        <PasswordField
          label={copy.password}
          autoComplete="current-password"
          value={password}
          error={errors.password}
          errorId="login-password-error"
          showLabel={copy.showPassword}
          hideLabel={copy.hidePassword}
          onChange={(event) => {
            setPassword(event.target.value);
            if (errors.password) {
              setErrors((prev) => ({ ...prev, password: undefined }));
            }
          }}
        />
      </div>

      <Button
        type="submit"
        variant="primary"
        className="mt-2 w-full min-h-11"
        loading={pending}
      >
        {copy.submit}
      </Button>
    </form>
  );
}
