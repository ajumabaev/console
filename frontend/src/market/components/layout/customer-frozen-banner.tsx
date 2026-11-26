"use client";

import { useAuth } from "@/market/components/auth/auth-provider";
import { dictionaries } from "@/market/lib/i18n";
import { useClientLocale } from "@/market/lib/use-client-locale";

export function CustomerFrozenBanner() {
  const { canShop, user } = useAuth();
  const { locale } = useClientLocale();
  if (canShop || !user?.id) return null;

  return (
    <p
      className="shrink-0 border-b border-ink/10 bg-inset px-4 py-2 text-center font-sans text-[12px] tracking-meta text-muted"
      role="status"
    >
      {dictionaries[locale].customerFrozenBanner}
    </p>
  );
}