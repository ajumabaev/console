"use client";

import { CenterModal } from "@/market/components/drawers/center-modal";
import { useDrawer } from "@/market/components/drawers/drawer-provider";
import { dictionaries } from "@/market/lib/i18n";
import { getCareNotice } from "@/market/lib/legal";
import { useClientLocale } from "@/market/lib/use-client-locale";

function NoticeBody({ paragraphs }: { paragraphs: string[] }) {
  return (
    <div className="space-y-5">
      {paragraphs.map((paragraph) => (
        <p
          key={paragraph}
          className="font-sans text-[13px] font-normal leading-[1.8] tracking-wide text-muted md:text-[14px]"
        >
          {paragraph}
        </p>
      ))}
    </div>
  );
}

export function InfoModals() {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const { active, closeDrawer } = useDrawer();
  const shipping = getCareNotice(locale, "shipping");

  return (
    <CenterModal open={active === "shipping"} title={t.footerShipping} onClose={closeDrawer}>
      <NoticeBody paragraphs={shipping.paragraphs} />
    </CenterModal>
  );
}
