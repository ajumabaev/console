"use client";

import { SideDrawer } from "@/market/components/drawers/side-drawer";
import { useDrawer } from "@/market/components/drawers/drawer-provider";
import { useSiteConfig } from "@/market/components/site-config-provider";
import { socialHandle, telHref } from "@/market/lib/contact";
import { dictionaries } from "@/market/lib/i18n";
import { useClientLocale } from "@/market/lib/use-client-locale";

function ContactRow({
  label,
  href,
  value,
  external,
}: {
  label: string;
  href: string;
  value: string;
  external?: boolean;
}) {
  if (!value?.trim() || !href?.trim()) return null;
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-ink/10 py-6 md:py-7">
      <span className="font-sans text-[11px] font-normal uppercase tracking-[0.2em] text-muted">{label}</span>
      <a
        href={href}
        className="link-line pb-0.5 text-right font-sans text-[13px] font-normal tracking-wide text-ink"
        {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      >
        {value}
      </a>
    </div>
  );
}

export function ContactDrawer() {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const { active, closeDrawer } = useDrawer();
  const { contact } = useSiteConfig();

  return (
    <SideDrawer open={active === "contact"} title={t.contactUs} onClose={closeDrawer}>
      <p className="font-sans text-[13px] font-normal leading-relaxed tracking-wide text-muted md:text-[14px]">{t.contactIntro}</p>
      <div className="mt-12 border-t border-ink/10 md:mt-14">
        <ContactRow label={t.footerInstagram} href={contact.instagram} value={socialHandle(contact.instagram)} external />
        <ContactRow label={t.footerTelegram} href={contact.telegram} value={socialHandle(contact.telegram)} external />
        <ContactRow label={t.emailLabel} href={`mailto:${contact.email}`} value={contact.email} />
        <ContactRow label={t.phoneLabel} href={telHref(contact.phone)} value={contact.phone} />
      </div>
    </SideDrawer>
  );
}
