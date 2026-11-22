"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useState } from "react";

import { Spinner } from "@/market/components/ui/spinner";
import { dictionaries } from "@/market/lib/i18n";
import { resolveBootLocale } from "@/market/lib/locale-preference";

/**
 * Full-screen boot UI only — Telegram init, public config, auth/session.
 * Label is applied in useLayoutEffect so SSR/hydration markup stays identical
 * (locale boot script + client preference would otherwise mismatch server text).
 * Page/domain data loading uses skeletons inside routes — not this splash.
 */
export function SplashScreen() {
  const pathname = usePathname();
  const [label, setLabel] = useState<string | null>(null);

  useLayoutEffect(() => {
    const locale = resolveBootLocale(pathname);
    setLabel(dictionaries[locale]?.splashText ?? dictionaries.en.splashText);
  }, [pathname]);

  const spinnerLabel = label ?? "Loading";

  return (
    <main
      className="app-shell fixed inset-0 z-[60] flex min-h-dvh flex-col items-center justify-center gap-5 bg-cream p-6 text-center text-ink"
      style={{ backgroundColor: "#ffffff" }}
    >
      <Spinner className="text-gold" label={spinnerLabel} />
      {label ? (
        <p className="mt-2 font-sans text-sm text-muted">{label}</p>
      ) : (
        <p className="mt-2 min-h-5 font-sans text-sm text-muted opacity-0" aria-hidden>
          {"\u00a0"}
        </p>
      )}
    </main>
  );
}
