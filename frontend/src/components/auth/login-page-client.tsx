"use client";

import { useSearchParams } from "next/navigation";

import { LoginForm } from "@/components/auth/login-form";
import { LoginReasonToast } from "@/components/auth/login-reason-toast";
import type { AuthCopy } from "@/content/auth/messages";
import type { Locale } from "@/types/landing";

type LoginPageClientProps = {
  copy: AuthCopy;
  locale: Locale;
};

/** Reads query on client so login route can stay static (no RSC searchParams stall). */
export function LoginPageClient({ copy, locale }: LoginPageClientProps) {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");
  const demoStatus = searchParams.get("demo_status");
  const reason = searchParams.get("reason");

  return (
    <>
      <LoginReasonToast copy={copy} reason={reason} />
      <LoginForm
        copy={copy}
        locale={locale}
        nextPath={nextPath}
        demoStatus={demoStatus}
      />
    </>
  );
}