"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { OtpInput } from "@/components/ui/otp-input";
import { PasswordField } from "@/components/ui/password-field";
import { PhoneField } from "@/components/ui/phone-field";
import { showToast } from "@/components/toast/toast-provider";
import type { AuthCopy } from "@/content/auth/messages";
import { apiFetch } from "@/lib/api-client";
import {
  clearAuthSessionCookie,
  hrefAfterAuthSuccess,
  isDesignMode,
  syncCompanionSession,
  writeAuthSessionCookie,
} from "@/lib/auth-session";
import { clientToastMessage } from "@/lib/client-toast";
import { localizePath } from "@/lib/locale";
import { isValidUzPhone, toE164Uz } from "@/lib/phone";
import type {
  AuthSuccessResponse,
  RegisterStartResponse,
} from "@/types/api";
import type { Locale } from "@/types/landing";

type RegisterFormProps = {
  copy: AuthCopy;
  locale: Locale;
};

type FieldErrors = {
  firstName?: string;
  phone?: string;
  password?: string;
  confirmPassword?: string;
};

type Step = "form" | "code";

export function RegisterForm({ copy, locale }: RegisterFormProps) {
  const [step, setStep] = useState<Step>("form");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string>();
  const [phoneMasked, setPhoneMasked] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const codeTried = useRef("");
  /** Dev/no-SMS: fill+submit after OTP UI is painted. */
  const autoCodeRef = useRef<string | null>(null);

  const loginHref = localizePath("/login", locale);
  const termsHref = localizePath("/terms", locale);
  const privacyHref = localizePath("/privacy", locale);
  const dashboardHref = localizePath("/dashboard", locale);

  const clearError = (key: keyof FieldErrors) => {
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};

    if (!firstName.trim()) next.firstName = copy.errors.firstNameRequired;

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

    if (!confirmPassword.trim()) {
      next.confirmPassword = copy.errors.confirmRequired;
    } else if (confirmPassword !== password) {
      next.confirmPassword = copy.errors.passwordMismatch;
    }

    return next;
  };

  const onSubmitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fieldErrors = validate();
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    setPending(true);
    // Drop stale companion so an old expired session cannot kick after verify.
    clearAuthSessionCookie();
    try {
      if (isDesignMode()) {
        setPhoneMasked(toE164Uz(phone));
        setCode("");
        codeTried.current = "";
        setCodeError(undefined);
        autoCodeRef.current = "000000";
        setStep("code");
        return;
      }

      const started = await apiFetch<RegisterStartResponse>("/api/auth/register", {
        method: "POST",
        body: {
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          phone: toE164Uz(phone),
          password,
          locale,
        },
        skipAuthRefresh: true,
      });

      setPhoneMasked(started.phone_masked);
      setCode("");
      codeTried.current = "";
      setCodeError(undefined);
      // No SMS yet: any returned dev_code is auto-filled after OTP UI paints.
      autoCodeRef.current = started.dev_code?.length === 6 ? started.dev_code : null;
      setStep("code");
    } catch (error) {
      showToast(
        clientToastMessage(error, copy.errors.generic, {
          PHONE_TAKEN: copy.errors.phoneTaken,
          WEAK_PASSWORD: copy.errors.passwordShort,
          INVALID_PHONE: copy.errors.phoneInvalid,
          OTP_COOLDOWN: copy.errors.generic,
        }),
        "error",
      );
    } finally {
      setPending(false);
    }
  };

  const submitCode = async (value = code) => {
    if (value.length !== 6) {
      setCodeError(copy.errors.codeInvalid);
      return;
    }

    setPending(true);
    try {
      if (isDesignMode()) {
        writeAuthSessionCookie({ phone: toE164Uz(phone), role: "owner" });
        showToast(copy.successRegister, "success");
        window.location.assign(dashboardHref);
        return;
      }

      const data = await apiFetch<AuthSuccessResponse>("/api/auth/register/verify", {
        method: "POST",
        body: {
          phone: toE164Uz(phone),
          code: value,
        },
        skipAuthRefresh: true,
      });

      syncCompanionSession(data.session);
      showToast(copy.successRegister, "success");
      const next = hrefAfterAuthSuccess(data.session, locale, dashboardHref);
      // Full navigation so Set-Cookie JWTs are definitely on the next document request.
      window.location.assign(next);
    } catch (error) {
      setCodeError(copy.errors.codeInvalid);
      showToast(
        clientToastMessage(error, copy.errors.codeInvalid, {
          INVALID_OTP: copy.errors.codeInvalid,
          OTP_LOCKED: copy.errors.generic,
          REGISTRATION_EXPIRED: copy.errors.generic,
          PHONE_TAKEN: copy.errors.phoneTaken,
        }),
        "error",
      );
    } finally {
      setPending(false);
    }
  };

  // Paint OTP UI first, then auto-fill+verify when SMS is not available yet.
  useEffect(() => {
    if (step !== "code" || pending) return;
    const auto = autoCodeRef.current;
    if (!auto || auto.length !== 6) return;
    autoCodeRef.current = null;
    const timer = window.setTimeout(() => {
      setCode(auto);
    }, 550);
    return () => window.clearTimeout(timer);
  }, [step, pending]);

  useEffect(() => {
    if (step !== "code" || pending) return;
    if (code.length !== 6 || codeTried.current === code) return;
    codeTried.current = code;
    void submitCode(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- auto-submit when OTP is complete
  }, [code, step, pending]);

  const onResend = async () => {
    setPending(true);
    try {
      if (isDesignMode()) {
        autoCodeRef.current = "000000";
        setCode("");
        codeTried.current = "";
        showToast(copy.resendCode, "success");
        return;
      }
      const started = await apiFetch<RegisterStartResponse>(
        "/api/auth/register/resend",
        {
          method: "POST",
          body: { phone: toE164Uz(phone) },
          skipAuthRefresh: true,
        },
      );
      setCode("");
      codeTried.current = "";
      setCodeError(undefined);
      autoCodeRef.current =
        started.dev_code?.length === 6 ? started.dev_code : null;
      showToast(copy.resendCode, "success");
    } catch (error) {
      showToast(
        clientToastMessage(error, copy.errors.generic, {
          OTP_COOLDOWN: copy.errors.generic,
          REGISTRATION_EXPIRED: copy.errors.generic,
        }),
        "error",
      );
    } finally {
      setPending(false);
    }
  };

  const linkClass =
    "font-semibold text-ink underline decoration-border underline-offset-2 transition-colors hover:text-accent";

  if (step === "code") {
    return (
      <div className="space-y-4">
        <div className="space-y-1 text-center">
          <p className="text-sm font-semibold text-ink">{copy.registerCodeTitle}</p>
          <p className="text-sm leading-relaxed text-muted">
            {copy.registerCodeSubtitle}
            {phoneMasked ? (
              <>
                {" "}
                <span className="font-medium tabular-nums text-ink">{phoneMasked}</span>
              </>
            ) : null}
          </p>
        </div>

        <form
          className="space-y-4"
          method="post"
          action="#"
          onSubmit={(event) => {
            event.preventDefault();
            void submitCode();
          }}
          noValidate
        >
          <OtpInput
            label={copy.recovery.codeLabel}
            value={code}
            onChange={(next) => {
              setCode(next);
              if (codeError) setCodeError(undefined);
              if (next.length < 6) codeTried.current = "";
            }}
            autoFocus
            disabled={pending}
            invalid={Boolean(codeError)}
            error={codeError}
          />
          <Button
            type="submit"
            variant="primary"
            className="w-full min-h-11"
            loading={pending}
          >
            {copy.verifyCode}
          </Button>
        </form>

        <div className="flex flex-col items-center gap-2 pt-1">
          <Button
            type="button"
            variant="ghost"
            className="h-10 min-h-10 w-full"
            disabled={pending}
            onClick={() => void onResend()}
          >
            {copy.resendCode}
          </Button>
          <button
            type="button"
            className="text-sm font-medium text-muted transition-colors hover:text-ink"
            disabled={pending}
            onClick={() => {
              setStep("form");
              setCode("");
              codeTried.current = "";
              setCodeError(undefined);
            }}
          >
            ← {copy.registerTitle}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      method="post"
      action="#"
      onSubmit={onSubmitForm}
      noValidate
      autoComplete="on"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={copy.firstName}
          autoComplete="given-name"
          value={firstName}
          error={errors.firstName}
          errorId="register-first-name-error"
          onChange={(event) => {
            setFirstName(event.target.value);
            clearError("firstName");
          }}
        />
        <Field
          label={
            <>
              {copy.lastName}{" "}
              <span className="font-normal text-muted">{copy.lastNameOptional}</span>
            </>
          }
          autoComplete="family-name"
          value={lastName}
          onChange={(event) => setLastName(event.target.value)}
        />
      </div>

      <PhoneField
        label={copy.phone}
        value={phone}
        error={errors.phone}
        errorId="register-phone-error"
        onChange={(next) => {
          setPhone(next);
          clearError("phone");
        }}
      />

      <PasswordField
        label={copy.password}
        autoComplete="new-password"
        value={password}
        error={errors.password}
        errorId="register-password-error"
        showLabel={copy.showPassword}
        hideLabel={copy.hidePassword}
        onChange={(event) => {
          setPassword(event.target.value);
          clearError("password");
        }}
      />

      <PasswordField
        label={copy.confirmPassword}
        autoComplete="new-password"
        value={confirmPassword}
        error={errors.confirmPassword}
        errorId="register-confirm-error"
        showLabel={copy.showPassword}
        hideLabel={copy.hidePassword}
        onChange={(event) => {
          setConfirmPassword(event.target.value);
          clearError("confirmPassword");
        }}
      />

      <Button
        type="submit"
        variant="primary"
        className="mt-2 w-full min-h-11"
        loading={pending}
      >
        {copy.registerSubmit}
      </Button>

      <p className="text-center text-xs leading-relaxed text-muted">
        {copy.acceptBefore}{" "}
        <Link href={termsHref} className={linkClass}>
          {copy.acceptTerms}
        </Link>{" "}
        {copy.acceptAnd}{" "}
        <Link href={privacyHref} className={linkClass}>
          {copy.acceptPrivacy}
        </Link>
        {copy.acceptAfter}
      </p>

      <p className="pt-1 text-center text-sm text-muted">
        {copy.hasAccount}{" "}
        <Link
          href={loginHref}
          className="font-semibold text-ink underline decoration-border underline-offset-4 transition-colors hover:text-accent"
        >
          {copy.signIn}
        </Link>
      </p>
    </form>
  );
}
