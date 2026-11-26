"use client";

import { CaretRight } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { useAuth } from "@/market/components/auth/auth-provider";
import { SettingsOverlay } from "@/market/components/profile/settings-overlay";
import { Button } from "@/market/components/ui/button";
import { OtpInput } from "@/market/components/ui/otp-input";
import { PhoneField } from "@/market/components/ui/phone-field";
import { Spinner } from "@/market/components/ui/spinner";
import { TextField } from "@/market/components/ui/text-field";
import { ClientApiError } from "@/market/lib/api";
import { DRAWER_LEAVE_MS } from "@/market/components/drawers/side-drawer";
import { cn } from "@/market/lib/cn";
import { useFocusFirstField } from "@/market/lib/focus-first";
import { dictionaries, t as translate } from "@/market/lib/i18n";
import { maskEmail, maskPhone, isSyntheticEmail } from "@/market/lib/mask-email";
import { AUTH_BUSY_MIN_MS, OTP_SETTLE_MS, wait, withMinDelay } from "@/market/lib/min-delay";
import { requestOtpAllowingCooldown } from "@/market/lib/otp";
import { formatUzPhone, isCompleteUzPhone } from "@/market/lib/phone-uz";
import { useClientLocale } from "@/market/lib/use-client-locale";

export type IdentityIntent = "add_email" | "verify_email" | "add_phone" | "verify_phone";
export type SecureDrawerIntent = IdentityIntent | "change_password";

type IdentityStep = "contact" | "otp";
type PasswordStep = "contact" | "otp" | "reset";
type ForgotChannel = "email" | "phone";

function otpErrorMessage(err: unknown, t: Record<string, string>, fallback: string) {
  if (!(err instanceof ClientApiError)) return fallback;
  if (err.code === "NETWORK_OFFLINE") return t.networkOffline;
  if (err.code === "INVALID_CODE") return t.invalidCode;
  if (err.code === "TOO_MANY_ATTEMPTS") return t.tooManyAttempts;
  if (err.code === "OTP_COOLDOWN") return t.otpCooldown;
  if (err.code === "OTP_DEVICE_MISMATCH") return t.otpDeviceMismatch || fallback;
  if (err.code === "OTP_ALREADY_USED") return t.otpAlreadyUsed || t.invalidCode;
  if (err.code === "INVALID_OTP" || err.code === "OTP_EXPIRED") return t.invalidCode;
  if (err.code === "WEAK_PASSWORD") return t.weakPassword;
  if (err.code === "INVALID_PHONE") return t.invalidPhone;
  if (err.code === "INVALID_EMAIL") return t.invalidEmail || t.profileSaveError;
  if (err.code === "PHONE_TAKEN") return t.phoneTaken;
  if (err.code === "EMAIL_TAKEN") return t.emailTaken || t.profileSaveError;
  if (err.code === "PHONE_LOCKED") return t.phoneLocked;
  if (err.code === "EMAIL_LOCKED") return t.emailLocked;
  if (err.code === "PHONE_MISMATCH") return t.phoneMismatch || t.invalidPhone;
  if (err.code === "EMAIL_MISMATCH") return t.emailMismatch || t.profileSaveError;
  if (err.code === "EMAIL_REQUIRED") return t.emailRequired || t.profileSaveError;
  if (err.code === "PHONE_LOGIN_DISABLED") return t.phoneLoginDisabled || t.profileSaveError;
  if (err.code === "SMS_SEND_FAILED") return t.smsSendFailed;
  if (err.code === "EMAIL_SEND_FAILED") return t.emailSendFailed;
  if (err.code === "PASSWORD_MISMATCH") return t.passwordMismatch;
  return fallback;
}

export function SettingsSecureDrawer({
  intent,
  open,
  onClose,
  onSuccess,
}: {
  intent: SecureDrawerIntent | null;
  open: boolean;
  onClose: () => void;
  onSuccess?: (notice: string) => void;
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const {
    user,
    requestEmailCode,
    confirmEmailCode,
    requestEmailLinkCode,
    confirmEmailLinkCode,
    requestPhoneCode,
    confirmPhoneCode,
    requestPasswordCode,
    verifyPasswordCode,
    changePassword,
  } = useAuth();

  const [idStep, setIdStep] = useState<IdentityStep>("contact");
  const [pwStep, setPwStep] = useState<PasswordStep>("contact");
  const [channel, setChannel] = useState<ForgotChannel>("phone");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<string[]>([]);
  const otpTried = useRef("");
  const [activeIntent, setActiveIntent] = useState<SecureDrawerIntent | null>(intent);

  // Keep content mounted through the overlay leave animation.
  useEffect(() => {
    if (intent) {
      setActiveIntent(intent);
      return;
    }
    const timer = window.setTimeout(() => setActiveIntent(null), DRAWER_LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [intent]);

  const viewIntent = intent || activeIntent;
  const isPassword = viewIntent === "change_password";
  const autoVerifyKey = useRef("");

  useEffect(() => {
    if (!open || !intent) {
      autoVerifyKey.current = "";
      setOtp("");
      setPassword("");
      setConfirm("");
      setError("");
      setFields([]);
      otpTried.current = "";
      if (!open) {
        setEmail("");
        setPhone("");
      }
      return;
    }
    const verifyOnly = intent === "verify_email" || intent === "verify_phone";
    setIdStep(verifyOnly ? "otp" : "contact");
    setPwStep("contact");
    const accountEmail = user?.email?.trim() || "";
    const accountPhone = formatUzPhone(user?.phone || "");
    const hasEmail = Boolean(accountEmail) && !isSyntheticEmail(accountEmail);
    const hasPhone = Boolean(user?.phone_verified) && isCompleteUzPhone(accountPhone);
    setChannel(hasPhone ? "phone" : hasEmail ? "email" : "phone");
    // Prefill account contact only for password / verify — never for add_email / add_phone.
    setEmail(intent === "change_password" || intent === "verify_email" ? accountEmail : "");
    setPhone(intent === "change_password" || intent === "verify_phone" ? accountPhone : "");
    setOtp("");
    setPassword("");
    setConfirm("");
    setBusy(false);
    setError("");
    setFields([]);
    otpTried.current = "";

    if (!verifyOnly) return;

    const key = `${intent}:${user?.id ?? ""}`;
    if (autoVerifyKey.current === key) return;
    autoVerifyKey.current = key;

    // Skip intro modal: request OTP immediately for verify flows.
    let cancelled = false;
    void (async () => {
      setBusy(true);
      try {
        await withMinDelay(AUTH_BUSY_MIN_MS, async () => {
          await requestOtpAllowingCooldown(async () => {
            if (intent === "verify_email") await requestEmailCode();
            else await requestPhoneCode(undefined);
          });
        });
      } catch (err) {
        if (!cancelled) {
          setError(otpErrorMessage(err, t, t.profileSaveError));
          setFields([]);
        }
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, intent, user, requestEmailCode, requestPhoneCode, t]);

  const clearError = () => {
    setError("");
    setFields([]);
  };

  const fail = (message: string, next: string[] = []) => {
    setError(message);
    setFields(next);
  };

  const runBusy = async (fn: () => Promise<void>) => {
    setBusy(true);
    clearError();
    try {
      await withMinDelay(AUTH_BUSY_MIN_MS, fn);
    } catch (err) {
      fail(otpErrorMessage(err, t, t.profileSaveError), []);
      throw err;
    } finally {
      setBusy(false);
    }
  };

  const confirmIdentityOtp = async (code = otp) => {
    if (!intent || intent === "change_password") return;
    if (code.length !== 6) {
      fail(t.invalidCode, ["otp"]);
      return;
    }
    try {
      await runBusy(async () => {
        if (intent === "add_email") await confirmEmailLinkCode(code);
        else if (intent === "verify_email") await confirmEmailCode(code);
        else await confirmPhoneCode(code);
      });
      const notice =
        intent === "add_email" || intent === "verify_email" ? t.verifyEmailDone : t.verifyPhoneDone;
      onSuccess?.(notice);
      onClose();
    } catch {
      /* error already set */
    }
  };

  const advancePasswordOtp = async (code = otp) => {
    if (code.length !== 6) {
      fail(t.invalidCode, ["otp"]);
      return;
    }
    try {
      await runBusy(async () => {
        await verifyPasswordCode({
          code,
          email: channel === "email" ? email.trim() : undefined,
          phone: channel === "phone" ? phone.trim() : undefined,
        });
      });
      setOtp(code);
      clearError();
      setPwStep("reset");
    } catch {
      /* error already set — stay on OTP step */
    }
  };

  useEffect(() => {
    if (!intent || !open || busy) return;
    if (otp.length !== 6 || otpTried.current === otp) return;
    const identityOtp = intent !== "change_password" && idStep === "otp";
    const passwordOtp = intent === "change_password" && pwStep === "otp";
    if (!identityOtp && !passwordOtp) return;
    otpTried.current = otp;
    void (async () => {
      await wait(OTP_SETTLE_MS);
      if (identityOtp) await confirmIdentityOtp(otp);
      else await advancePasswordOtp(otp);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional OTP auto-submit
  }, [otp, open, busy, intent, idStep, pwStep]);

  const title = (() => {
    if (!viewIntent) return "";
    if (isPassword) {
      if (pwStep === "otp") return t.otpTitle;
      if (pwStep === "reset") return t.resetTitle;
      return t.changePasswordTitle || t.settingsPassword;
    }
    if (idStep === "otp") return t.otpTitle;
    if (viewIntent === "add_email") return t.addEmailTitle || t.emailLabel;
    if (viewIntent === "verify_email") return t.verifyEmailConfirm;
    if (viewIntent === "add_phone") return t.addPhoneTitle || t.phoneLabel;
    return t.verifyPhoneConfirm;
  })();

  const panelRef = useRef<HTMLDivElement>(null);
  const focusKey = viewIntent
    ? `${viewIntent}:${isPassword ? pwStep : idStep}:${channel}`
    : null;
  useFocusFirstField(panelRef, open && Boolean(viewIntent) && !busy, focusKey);

  const onBack = (() => {
    if (!viewIntent || !open) return undefined;
    if (isPassword) {
      if (pwStep === "otp") {
        return () => {
          setOtp("");
          otpTried.current = "";
          clearError();
          setPwStep("contact");
        };
      }
      if (pwStep === "reset") {
        return () => {
          setPassword("");
          setConfirm("");
          clearError();
          setPwStep("otp");
        };
      }
      return undefined;
    }
    if (idStep === "otp") {
      // Verify flows skip the intro step — back closes instead of returning to it.
      if (viewIntent === "verify_email" || viewIntent === "verify_phone") return undefined;
      return () => {
        setOtp("");
        otpTried.current = "";
        clearError();
        setIdStep("contact");
      };
    }
    return undefined;
  })();

  const sendIdentityCode = async (mode: "advance" | "resend" = "advance") => {
    if (!intent || intent === "change_password") return;
    const request = async (task: () => Promise<void>) => {
      await runBusy(async () => {
        const status = await requestOtpAllowingCooldown(task);
        if (status === "cooldown" && mode === "resend") {
          throw new ClientApiError("OTP_COOLDOWN", "", 429);
        }
      });
      setOtp("");
      otpTried.current = "";
      setIdStep("otp");
    };
    if (intent === "add_email") {
      const value = email.trim();
      if (!value || !value.includes("@")) {
        fail(t.invalidEmail || t.requiredField, ["email"]);
        return;
      }
      await request(() => requestEmailLinkCode(value));
      return;
    }
    if (intent === "verify_email") {
      await request(() => requestEmailCode());
      return;
    }
    if (intent === "add_phone" || intent === "verify_phone") {
      const value = phone.trim();
      if (!isCompleteUzPhone(value)) {
        fail(t.invalidPhone, ["phone"]);
        return;
      }
      await request(() => requestPhoneCode(intent === "add_phone" ? value : undefined));
    }
  };

  const sendPasswordCode = async (nextChannel: ForgotChannel = channel) => {
    setChannel(nextChannel);
    const alreadyOnOtp = pwStep === "otp";
    const request = async (task: () => Promise<void>) => {
      await runBusy(async () => {
        const status = await requestOtpAllowingCooldown(task);
        if (status === "cooldown" && alreadyOnOtp) {
          throw new ClientApiError("OTP_COOLDOWN", "", 429);
        }
      });
      setOtp("");
      otpTried.current = "";
      setPwStep("otp");
    };
    if (nextChannel === "phone") {
      if (!isCompleteUzPhone(phone)) {
        fail(t.invalidPhone, ["phone"]);
        return;
      }
      await request(() => requestPasswordCode({ phone: phone.trim() }));
      return;
    }
    const value = email.trim();
    if (!value || !value.includes("@")) {
      fail(t.invalidEmail || t.requiredField, ["email"]);
      return;
    }
    await request(() => requestPasswordCode({ email: value }));
  };

  const submitNewPassword = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < 8) {
      fail(t.weakPassword, ["password"]);
      return;
    }
    if (password !== confirm) {
      fail(t.passwordMismatch, ["password", "confirm"]);
      return;
    }
    try {
      await runBusy(async () => {
        await changePassword({
          code: otp,
          password,
          email: channel === "email" ? email.trim() : undefined,
          phone: channel === "phone" ? phone.trim() : undefined,
        });
      });
      onSuccess?.(t.passwordChanged || t.profileSaved);
      onClose();
    } catch {
      /* error already set */
    }
  };

  return (
    <SettingsOverlay open={open} title={title} onClose={onClose} onBack={onBack}>
      {viewIntent ? (
      <div ref={panelRef}>
        {isPassword && pwStep === "contact" ? (
          (() => {
            const accountEmail = user?.email?.trim() || "";
            const accountPhone = formatUzPhone(user?.phone || "");
            const hasEmail = Boolean(accountEmail) && !isSyntheticEmail(accountEmail);
            const hasPhone = Boolean(user?.phone_verified) && isCompleteUzPhone(accountPhone);
            const channels: Array<{ id: ForgotChannel; label: string; available: boolean }> = [
              { id: "phone", label: t.passwordViaPhone, available: hasPhone },
              { id: "email", label: t.passwordViaEmail, available: hasEmail },
            ];
            const firstAvailable = channels.find((item) => item.available)?.id;

            return (
              <div>
                <div className="divide-y divide-ink/10">
                  {channels.map((item) => {
                    const loading = busy && channel === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={!item.available || busy}
                        aria-busy={loading || undefined}
                        data-focus-first={item.id === firstAvailable ? true : undefined}
                        className={cn(
                          "flex w-full items-center justify-between gap-6 bg-transparent py-5 text-left text-ink sm:py-6",
                          item.available ? null : "cursor-not-allowed opacity-40",
                        )}
                        onClick={() => {
                          if (!item.available || busy) return;
                          clearError();
                          void sendPasswordCode(item.id).catch(() => undefined);
                        }}
                      >
                        <span className="font-sans text-[13px] font-normal tracking-body">{item.label}</span>
                        {loading ? (
                          <Spinner size={16} className="shrink-0 text-current" />
                        ) : (
                          <CaretRight weight="thin" size={16} className="shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
                {open && !hasEmail && !hasPhone ? (
                  <p className="mt-6 font-sans text-[13px] font-normal tracking-body text-[var(--danger)]">
                    {t.emailRequired}
                  </p>
                ) : null}
                {open && error ? (
                  <p className="mt-6 font-sans text-[13px] font-normal tracking-body text-[var(--danger)]">{error}</p>
                ) : null}
              </div>
            );
          })()
        ) : null}

        {isPassword && pwStep === "otp" ? (
          <div key={`${viewIntent}-pw-otp`}>
            <p className="mb-10 max-w-[28rem] font-sans text-[14px] font-normal leading-[1.75] tracking-body text-muted md:mb-12 md:text-[15px]">
              {channel === "phone"
                ? translate(t, "otpPhoneIntro", { phone: maskPhone(formatUzPhone(phone)) })
                : translate(t, "otpIntro", { email: maskEmail(email) })}
            </p>
            <OtpInput
              key={`${viewIntent}-pw-otp-input`}
              value={otp}
              onChange={(next) => {
                clearError();
                setOtp(next);
              }}
              autoFocus
              label={t.otpLabel}
              invalid={fields.includes("otp")}
              error={fields.includes("otp") ? error : undefined}
              disabled={busy}
            />
            {error && !fields.includes("otp") ? (
              <p className="mt-6 font-sans text-[13px] font-normal tracking-body text-[var(--danger)]">{error}</p>
            ) : null}
            <Button
              type="button"
              variant="secondary"
              className="mt-10 w-full"
              loading={busy}
              onClick={() => void sendPasswordCode().catch(() => undefined)}
            >
              {t.resendCode}
            </Button>
          </div>
        ) : null}

        {isPassword && pwStep === "reset" ? (
          <form
            key={`${viewIntent}-pw-reset`}
            noValidate
            onSubmit={(event) => void submitNewPassword(event)}
            className="space-y-8"
          >
            <TextField
              id="settings-pw-new"
              label={t.newPassword}
              type="password"
              autoComplete="new-password"
              value={password}
              disabled={busy}
              invalid={fields.includes("password")}
              onChange={(event) => {
                clearError();
                setPassword(event.target.value);
              }}
            />
            <TextField
              id="settings-pw-confirm"
              label={t.confirmPassword}
              type="password"
              autoComplete="new-password"
              value={confirm}
              disabled={busy}
              invalid={fields.includes("confirm")}
              onChange={(event) => {
                clearError();
                setConfirm(event.target.value);
              }}
            />
            {error ? (
              <p className="font-sans text-[13px] font-normal tracking-body text-[var(--danger)]">{error}</p>
            ) : null}
            <Button type="submit" className="w-full" loading={busy}>
              {t.resetSubmit}
            </Button>
          </form>
        ) : null}

        {!isPassword && idStep === "contact" ? (
          <form
            key={`${viewIntent}-contact`}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void sendIdentityCode("advance").catch(() => undefined);
            }}
            className="space-y-8"
          >
            {viewIntent === "add_email" ? (
              <TextField
                id="settings-add-email"
                label={t.emailLabel}
                type="email"
                autoComplete="email"
                value={email}
                disabled={busy}
                invalid={fields.includes("email")}
                onChange={(event) => {
                  clearError();
                  setEmail(event.target.value);
                }}
              />
            ) : null}
            {viewIntent === "add_phone" ? (
              <PhoneField
                id="settings-add-phone"
                label={t.phoneLabel}
                value={phone}
                disabled={busy}
                invalid={fields.includes("phone")}
                onChange={(next) => {
                  clearError();
                  setPhone(next);
                }}
              />
            ) : null}
            {error ? (
              <p className="font-sans text-[13px] font-normal tracking-body text-[var(--danger)]">{error}</p>
            ) : null}
            <Button type="submit" className="w-full" loading={busy}>
              {viewIntent === "add_phone" ? t.sendSms : t.sendCode}
            </Button>
          </form>
        ) : null}

        {!isPassword && idStep === "otp" ? (
          <div key={`${viewIntent}-id-otp`}>
            <p className="mb-10 max-w-[28rem] font-sans text-[14px] font-normal leading-[1.75] tracking-body text-muted md:mb-12 md:text-[15px]">
              {viewIntent === "add_phone" || viewIntent === "verify_phone"
                ? translate(t, "otpPhoneIntro", {
                    phone: maskPhone(formatUzPhone(phone || user?.phone || "")),
                  })
                : translate(t, "otpIntro", { email: maskEmail(email || user?.email || "") })}
            </p>
            <OtpInput
              key={`${viewIntent}-id-otp-input`}
              value={otp}
              onChange={(next) => {
                clearError();
                setOtp(next);
              }}
              autoFocus
              label={t.otpLabel}
              invalid={fields.includes("otp")}
              error={fields.includes("otp") ? error : undefined}
              disabled={busy}
            />
            {error && !fields.includes("otp") ? (
              <p className="mt-6 font-sans text-[13px] font-normal tracking-body text-[var(--danger)]">{error}</p>
            ) : null}
            <Button
              type="button"
              variant="secondary"
              className="mt-10 w-full"
              loading={busy}
              onClick={() => void sendIdentityCode("resend").catch(() => undefined)}
            >
              {t.resendCode}
            </Button>
          </div>
        ) : null}
      </div>
      ) : null}
    </SettingsOverlay>
  );
}
