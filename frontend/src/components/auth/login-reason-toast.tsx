"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { showToast } from "@/components/toast/toast-provider";
import type { AuthCopy } from "@/content/auth/messages";

type LoginReasonToastProps = {
  copy: AuthCopy;
  reason?: string | null;
};

/** One-shot toast for kick-out reasons — never put this text into the login subtitle. */
export function LoginReasonToast({ copy, reason }: LoginReasonToastProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const fired = useRef(false);

  useEffect(() => {
    if (fired.current) return;
    if (reason !== "session_expired" && reason !== "auth") return;
    fired.current = true;

    showToast(
      reason === "session_expired"
        ? copy.toastSessionExpired
        : copy.toastAuthRequired,
      reason === "session_expired" ? "warning" : "info",
    );

    const next = new URLSearchParams(searchParams.toString());
    next.delete("reason");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [copy, pathname, reason, router, searchParams]);

  return null;
}
