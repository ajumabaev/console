"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { OtpInput } from "@/components/ui/otp-input";
import { PasswordField } from "@/components/ui/password-field";
import { PhoneField } from "@/components/ui/phone-field";
import { showToast } from "@/components/toast/toast-provider";
import type { AuthCopy } from "@/content/auth/messages";
import { apiFetch } from "@/lib/api-client";
import { isDesignMode } from "@/lib/auth-session";
import { clientToastMessage } from "@/lib/client-toast";
import { localizePath } from "@/lib/locale";
import { isValidUzPhone, toE164Uz } from "@/lib/phone";
import type { Locale } from "@/types/landing";

type Step = "phone" | "code" | "password";

type ForgotPasswordFormProps = {
  copy: AuthCopy;
  locale: Locale;
  step: Step;
  onStepChange: (step: Step) => void;
};

type ForgotStartResponse = {
  ok: boolean;
  phone_masked?: string;
  expires_in?: number;
  dev_code?: string;
  auto_accept?: boolean;
};

type ForgotVerifyResponse = {
  ok: boolean;
  reset_token: string;
  expires_in?: number;
};

const otpSendErrorMap = (copy: AuthCopy) => ({
  OTP_COOLDOWN: copy.errors.rateLimited,
  OTP_RATE_LIMIT: copy.errors.rateLimited,
  SMS_SEND_FAILED: copy.errors.smsSendFailed,
  SMS_NOT_CONFIGURED: copy.errors.smsSendFailed,
  INVALID_PHONE: copy.errors.phoneInvalid,
  DEVICE_REQUIRED: copy.errors.deviceMismatch,
});

export function ForgotPasswordForm({
  copy,
  locale,
  step,
  onStepChange,
}: ForgotPasswordFormProps) {
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [phoneError, setPhoneError] = useState<string>();
  const [codeError, setCodeError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [confirmError, setConfirmError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const codeTried = useRef("");
  const autoCodeRef = useRef<string | null>(null);

  const loginHref = localizePath("/login", locale);

  const submitPhone = async (event: FormEvent) => {
    event.preventDefault();
    if (!phone) {
      setPhoneError(copy.errors.phoneRequired);
      return;
    }
    if (!isValidUzPhone(phone)) {
      setPhoneError(copy.errors.phoneInvalid);
      return;
    }

    setPending(true);
    try {
      if (isDesignMode()) {
        setCode("");
        codeTried.current = "";
        setCodeError(undefined);
        autoCodeRef.current = "000000";
        onStepChange("code");
        return;
      }

      const started = await apiFetch<ForgotStartResponse>("/api/auth/password/forgot", {
        method: "POST",
        body: { phone: toE164Uz(phone) },
        skipAuthRefresh: true,
      });

      setCode("");
      codeTried.current = "";
      setCodeError(undefined);
      setResetToken(null);
      autoCodeRef.current = started.dev_code?.length === 6 ? started.dev_code : null;
      onStepChange("code");
    } catch (error) {
      showToast(
        clientToastMessage(error, copy.errors.generic, otpSendErrorMap(copy)),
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
        setResetToken("design-reset-token");
        setPassword("");
        setConfirmPassword("");
        setPasswordError(undefined);
        setConfirmError(undefined);
        onStepChange("password");
        return;
      }

      const verified = await apiFetch<ForgotVerifyResponse>(
        "/api/auth/password/forgot/verify",
        {
          method: "POST",
          body: { phone: toE164Uz(phone), code: value },
          skipAuthRefresh: true,
        },
      );
      setResetToken(verified.reset_token);
      setPassword("");
      setConfirmPassword("");
      setPasswordError(undefined);
      setConfirmError(undefined);
      onStepChange("password");
    } catch (error) {
      const otpMessage = clientToastMessage(error, copy.errors.codeWrong, {
        INVALID_OTP: copy.errors.codeWrong,
        OTP_LOCKED: copy.errors.codeLocked,
        OTP_EXPIRED: copy.errors.codeExpired,
        INVALID_TOKEN: copy.errors.codeExpired,
        OTP_DEVICE_MISMATCH: copy.errors.deviceMismatch,
        DEVICE_REQUIRED: copy.errors.deviceMismatch,
      });
      setCodeError(otpMessage);
      showToast(otpMessage, "error");
    } finally {
      setPending(false);
    }
  };

  useEffect(() => {
    if (step !== "code" || pending) return;
    const auto = autoCodeRef.current;
    if (auto && auto.length === 6 && code !== auto) {
      setCode(auto);
      return;
    }
    if (code.length !== 6 || codeTried.current === code) return;
    codeTried.current = code;
    void submitCode(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- auto-submit when OTP is complete
  }, [code, step, pending]);

  const submitPassword = async (event: FormEvent) => {
    event.preventDefault();
    let hasError = false;

    if (!password.trim()) {
      setPasswordError(copy.errors.passwordRequired);
      hasError = true;
    } else if (password.trim().length < 8) {
      setPasswordError(copy.errors.passwordShort);
      hasError = true;
    }

    if (!confirmPassword.trim()) {
      setConfirmError(copy.errors.confirmRequired);
      hasError = true;
    } else if (confirmPassword !== password) {
      setConfirmError(copy.errors.passwordMismatch);
      hasError = true;
    }

    if (hasError) return;
    if (!resetToken) {
      showToast(copy.errors.codeExpired, "error");
      onStepChange("phone");
      return;
    }

    setPending(true);
    try {
      if (isDesignMode()) {
        showToast(copy.successPasswordReset, "success");
        window.location.assign(loginHref);
        return;
      }

      await apiFetch<{ ok: boolean }>("/api/auth/password/reset", {
        method: "POST",
        body: { reset_token: resetToken, new_password: password },
        skipAuthRefresh: true,
      });
      showToast(copy.successPasswordReset, "success");
      window.location.assign(loginHref);
    } catch (error) {
      showToast(
        clientToastMessage(error, copy.errors.generic, {
          WEAK_PASSWORD: copy.errors.passwordShort,
          INVALID_TOKEN: copy.errors.codeExpired,
          RESET_DEVICE_MISMATCH: copy.errors.deviceMismatch,
          DEVICE_REQUIRED: copy.errors.deviceMismatch,
        }),
        "error",
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <div>
      {step === "phone" ? (
        <form
          className="space-y-4"
          method="post"
          action="#"
          onSubmit={submitPhone}
          noValidate
        >
          <PhoneField
            label={copy.phone}
            value={phone}
            error={phoneError}
            errorId="recovery-phone-error"
            onChange={(next) => {
              setPhone(next);
              if (phoneError) setPhoneError(undefined);
            }}
          />
          <Button type="submit" variant="primary" className="w-full min-h-11" loading={pending}>
            {copy.sendCode}
          </Button>
        </form>
      ) : null}

      {step === "code" ? (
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
          <Button type="submit" variant="primary" className="w-full min-h-11" loading={pending}>
            {copy.verifyCode}
          </Button>
        </form>
      ) : null}

      {step === "password" ? (
        <form
          className="space-y-4"
          method="post"
          action="#"
          onSubmit={submitPassword}
          noValidate
        >
          <PasswordField
            label={copy.newPassword}
            autoComplete="new-password"
            value={password}
            error={passwordError}
            errorId="recovery-password-error"
            showLabel={copy.showPassword}
            hideLabel={copy.hidePassword}
            onChange={(event) => {
              setPassword(event.target.value);
              if (passwordError) setPasswordError(undefined);
            }}
          />
          <PasswordField
            label={copy.confirmPassword}
            autoComplete="new-password"
            value={confirmPassword}
            error={confirmError}
            errorId="recovery-confirm-error"
            showLabel={copy.showPassword}
            hideLabel={copy.hidePassword}
            onChange={(event) => {
              setConfirmPassword(event.target.value);
              if (confirmError) setConfirmError(undefined);
            }}
          />
          <Button type="submit" variant="primary" className="w-full min-h-11" loading={pending}>
            {copy.savePassword}
          </Button>
        </form>
      ) : null}

      <p className="mt-6 text-center text-sm text-muted">
        {copy.rememberedPassword}{" "}
        <Link
          href={loginHref}
          className="font-semibold text-ink underline decoration-border underline-offset-4 transition-colors hover:text-accent"
        >
          {copy.toSignIn}
        </Link>
      </p>
    </div>
  );
}
