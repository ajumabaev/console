"use client";

import { useState } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import type { AuthCopy } from "@/content/auth/messages";
import type { Locale } from "@/types/landing";

type RegisterAuthProps = {
  copy: AuthCopy;
  locale: Locale;
  logoAlt: string;
  homeHref: string;
};

/** Client shell so OTP step can swap the single page title / help text. */
export function RegisterAuth({
  copy,
  locale,
  logoAlt,
  homeHref,
}: RegisterAuthProps) {
  const [header, setHeader] = useState({
    title: copy.registerTitle,
    subtitle: copy.registerSubtitle,
  });

  return (
    <AuthShell
      locale={locale}
      logoAlt={logoAlt}
      homeHref={homeHref}
      title={header.title}
      subtitle={header.subtitle}
    >
      <RegisterForm
        copy={copy}
        locale={locale}
        onStepChange={(step) => {
          if (step === "code") {
            setHeader({
              title: copy.registerCodeTitle,
              subtitle: copy.registerCodeSubtitle,
            });
            return;
          }
          setHeader({
            title: copy.registerTitle,
            subtitle: copy.registerSubtitle,
          });
        }}
      />
    </AuthShell>
  );
}
