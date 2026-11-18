"use client";

import { Gift } from "@phosphor-icons/react";

import { EmptyState } from "@/market/components/ui/empty-state";
import { dictionaries } from "@/market/lib/i18n";
import type { Locale } from "@/market/lib/i18n/locale";

export function HomeEmpty({ locale }: { locale: Locale }) {
  const t = dictionaries[locale];

  return (
    <section className="flex min-h-[calc(100dvh-var(--bottom-nav-h))] flex-col pt-[calc(env(safe-area-inset-top,0px)+var(--tg-safe-top,0px))]">
      <EmptyState fill icon={<Gift size={34} weight="duotone" />} description={t.homeEmptyText} />
    </section>
  );
}
