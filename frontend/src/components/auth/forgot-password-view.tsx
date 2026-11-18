"use client";

import { useState } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import type { AuthCopy } from "@/content/auth/messages";
import type { Locale } from "@/types/landing";

type Step = "phone" | "code" | "password";

type ForgotPasswordViewProps = {
  copy: AuthCopy;
  locale: Locale;
  logoAlt: string;
  homeHref: string;
};

export function ForgotPasswordView({
  copy,
  locale,
  logoAlt,
  homeHref,
}: ForgotPasswordViewProps) {
  const [step, setStep] = useState<Step>("phone");

  const subtitle =
    step === "phone"
      ? copy.recovery.phoneSubtitle
      : step === "code"
        ? copy.recovery.codeSubtitle
        : copy.recovery.passwordSubtitle;

  return (
    <AuthShell
      locale={locale}
      logoAlt={logoAlt}
      homeHref={homeHref}
      title={copy.recovery.title}
      subtitle={subtitle}
    >
      <ForgotPasswordForm
        copy={copy}
        locale={locale}
        step={step}
        onStepChange={setStep}
      />
    </AuthShell>
  );
}
