"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";

import { FinalCtaBanner } from "@/components/landing/final-cta";
import { Reveal, RevealGroup, RevealItem } from "@/components/landing/reveal";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { cn } from "@/lib/cn";
import type { LandingContent, Locale } from "@/types/landing";

type FaqProps = {
  content: LandingContent["faq"];
  finalCta: LandingContent["finalCta"];
  locale: Locale;
};

export function Faq({ content, finalCta, locale }: FaqProps) {
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    if (openId === null) return;
    const ids = new Set(content.items.map((item) => item.id));
    if (!ids.has(openId)) setOpenId(null);
  }, [content.items, openId]);

  return (
    <section
      id={content.id}
      className="storebox-section flex flex-col justify-center bg-canvas py-12 sm:py-20"
    >
      <Container className="w-full">
        <Reveal>
          <SectionHeading>{content.headline}</SectionHeading>
        </Reveal>

        <RevealGroup
          stagger={0.045}
          className="mx-auto mt-10 max-w-3xl divide-y divide-border sm:mt-16"
        >
          {content.items.map((item) => {
            const isOpen = openId === item.id;
            return (
              <RevealItem key={item.id}>
                <button
                  type="button"
                  className="flex min-h-12 w-full items-center justify-between gap-4 py-5 text-left sm:py-6"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                >
                  <span className="font-display text-sm font-semibold tracking-tight text-ink sm:text-base">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 shrink-0 text-muted transition-transform duration-200 ease-out",
                      isOpen && "rotate-180",
                    )}
                    strokeWidth={1.75}
                  />
                </button>
                <div
                  className={cn(
                    "grid transition-[grid-template-rows] duration-200 ease-out",
                    isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                  )}
                >
                  <div className="overflow-hidden">
                    <p className="pb-5 text-sm leading-relaxed text-muted sm:pb-6">
                      {item.answer}
                    </p>
                  </div>
                </div>
              </RevealItem>
            );
          })}
        </RevealGroup>

        <Reveal variant="scale" className="mt-10 sm:mt-16">
          <FinalCtaBanner content={finalCta} locale={locale} />
        </Reveal>
      </Container>
    </section>
  );
}
