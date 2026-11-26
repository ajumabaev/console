"use client";

import { CaretDown, CreditCard, Headphones, Truck } from "@phosphor-icons/react";
import { useId, useMemo, useState, type ReactNode } from "react";

import { useSiteConfig } from "@/market/components/site-config-provider";
import { cn } from "@/market/lib/cn";
import { socialHandle } from "@/market/lib/contact";
import { dictionaries } from "@/market/lib/i18n";
import { useClientLocale } from "@/market/lib/use-client-locale";

type HelpSectionId = "payment" | "shipping" | "support";

function CartInfoAccordion({
  icon,
  title,
  help,
  open,
  onToggle,
  children,
}: {
  icon: ReactNode;
  title: string;
  help: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const panelId = useId();

  return (
    <div
      className={cn(
        "overflow-hidden rounded-control border bg-surface transition-colors",
        open ? "border-gold/30" : "border-ink/10",
      )}
    >
      <button
        type="button"
        className="flex w-full items-center gap-3 bg-transparent px-3.5 py-3.5 text-left text-ink"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold">
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-sans text-[13px] font-semibold tracking-body text-ink">{title}</span>
          <span className="mt-0.5 block font-sans text-[12px] font-normal leading-snug tracking-meta text-muted">
            {help}
          </span>
        </span>
        <CaretDown
          weight="bold"
          size={14}
          className={cn("shrink-0 text-muted transition-transform duration-300", open && "rotate-180")}
        />
      </button>
      <div
        className={cn(
          "grid min-h-0 overflow-hidden transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div
            id={panelId}
            className="border-t border-ink/10 px-3.5 py-3.5 pl-[3.75rem] font-sans text-[13px] font-normal leading-relaxed text-muted"
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

function SupportBody({ template, handle, href }: { template: string; handle: string; href: string }) {
  const [before = "", after = ""] = template.split("{telegram}");
  const link =
    href && handle ? (
      <a href={href} target="_blank" rel="noreferrer" className="font-semibold text-ink no-underline">
        {handle}
      </a>
    ) : (
      <span className="font-semibold text-ink">{handle || "Telegram"}</span>
    );
  return (
    <>
      {before}
      {link}
      {after}
    </>
  );
}

export function CartHelpAccordions() {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const { contact, telegramBotUsername } = useSiteConfig();
  const [openId, setOpenId] = useState<HelpSectionId | null>(null);

  const support = useMemo(() => {
    const bot = (telegramBotUsername || "").replace(/^@/, "").trim();
    const href =
      (contact.telegram || "").trim() || (bot ? `https://t.me/${bot}` : "");
    const handle = href ? socialHandle(href) || (bot ? `@${bot}` : "") : "";
    return { href, handle };
  }, [contact.telegram, telegramBotUsername]);

  const toggle = (id: HelpSectionId) => {
    setOpenId((current) => (current === id ? null : id));
  };

  return (
    <div className="flex flex-col gap-2">
      <CartInfoAccordion
        icon={<CreditCard weight="duotone" size={22} />}
        title={t.cartPayment}
        help={t.cartPaymentHelp}
        open={openId === "payment"}
        onToggle={() => toggle("payment")}
      >
        {t.cartPaymentBody}
      </CartInfoAccordion>
      <CartInfoAccordion
        icon={<Truck weight="duotone" size={22} />}
        title={t.cartShipping}
        help={t.cartShippingHelp}
        open={openId === "shipping"}
        onToggle={() => toggle("shipping")}
      >
        {t.cartShippingBody}
      </CartInfoAccordion>
      <CartInfoAccordion
        icon={<Headphones weight="duotone" size={22} />}
        title={t.cartSupport}
        help={t.cartSupportHelp}
        open={openId === "support"}
        onToggle={() => toggle("support")}
      >
        <SupportBody template={t.cartSupportBody} handle={support.handle} href={support.href} />
      </CartInfoAccordion>
    </div>
  );
}
