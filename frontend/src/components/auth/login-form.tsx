"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/password-field";
import { PhoneField } from "@/components/ui/phone-field";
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

  const registerHref = localizePath("/register", locale);
  const forgotHref = localizePath("/forgot-password", locale);
  const dashboardHref = localizePath("/dashboard", locale);
  const successHref = resolveAuthNextPath(nextPath, locale, dashboardHref);
  const designMode = isDesignMode();
  const demo: DemoStatus | null =
    designMode && isDemoStatus(demoStatus) ? demoStatus : null;

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};

    if (!phone) {
      next.phone = copy.errors.phoneRequired;
    } else if (!isValidUzPhone(phone)) {
      next.phone = copy.errors.phoneInvalid;
    }

    if (!password.trim()) {
      next.password = copy.errors.passwordRequired;
    } else if (password.trim().length < 6) {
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
            phone: toE164Uz(phone),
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
      window.location.assign(
        hrefAfterAuthSuccess(data.session, locale, successHref),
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
      <PhoneField
        label={copy.phone}
        value={phone}
        error={errors.phone}
        errorId="login-phone-error"
        onChange={(next) => {
          setPhone(next);
          if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
        }}
      />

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
        <div className="flex justify-end">
          <Link
            href={forgotHref}
            className="text-sm font-medium text-muted transition-colors hover:text-ink"
          >
            {copy.forgotPassword}
          </Link>
        </div>
      </div>

      <Button
        type="submit"
        variant="primary"
        className="mt-2 w-full min-h-11"
        loading={pending}
      >
        {copy.submit}
      </Button>

      <p className="pt-2 text-center text-sm text-muted">
        {copy.noAccount}{" "}
        <Link
          href={registerHref}
          className="font-semibold text-ink underline decoration-border underline-offset-4 transition-colors hover:text-accent"
        >
          {copy.register}
        </Link>
      </p>
    </form>
  );
}
