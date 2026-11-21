import { Check } from "lucide-react";
import Link from "next/link";

import { Reveal, RevealGroup, RevealItem } from "@/components/landing/reveal";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { cn } from "@/lib/cn";
import { formatUzs } from "@/lib/format";
import { resolveHref } from "@/lib/href";
import type { LandingContent, Locale } from "@/types/landing";

type PricingProps = {
  content: LandingContent["pricing"];
  locale: Locale;
};

export function Pricing({ content, locale }: PricingProps) {
  return (
    <section
      id={content.id}
      className="storebox-section flex items-center bg-surface py-12 sm:py-20"
    >
      <Container className="w-full">
        <Reveal>
          <SectionHeading>{content.headline}</SectionHeading>
        </Reveal>

        <RevealGroup
          stagger={0.06}
          className="mt-10 grid gap-4 sm:mt-16 sm:gap-5 md:grid-cols-3"
        >
          {content.plans.map((plan) => {
            const isFree = plan.priceAmount === "0";
            const priceText = isFree
              ? content.freeLabel
              : formatUzs(plan.priceAmount);

            return (
              <RevealItem key={plan.id} variant="scale">
                <Link
                  href={resolveHref(plan.cta.href, locale)}
                  className={cn(
                    "group relative flex flex-col rounded-2xl bg-inset p-5 transition-[opacity,transform] duration-200 ease-out hover:opacity-95 active:scale-[0.995] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:p-6",
                    plan.popular && "mt-3 border border-accent md:mt-0",
                  )}
                >
                  {plan.popular ? (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-accent px-3 py-1 text-[11px] font-semibold text-on-accent">
                      {content.popularLabel}
                    </span>
                  ) : null}

                  <h3 className="font-display text-lg font-semibold tracking-tight text-ink">
                    {plan.name}
                  </h3>

                  <p className="mt-3 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                    <span
                      className={cn(
                        "text-3xl font-bold tabular-nums tracking-tight",
                        plan.popular ? "text-accent" : "text-ink",
                      )}
                    >
                      {priceText}
                    </span>
                    {!isFree ? (
                      <span className="text-sm text-muted">{content.currencySuffix}</span>
                    ) : null}
                    <span className="text-sm text-muted">/ {plan.period}</span>
                  </p>

                  <ul className="mt-6 flex-1 space-y-3">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5 text-sm text-ink">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success">
                          <Check className="h-3 w-3" strokeWidth={2} />
                        </span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <span
                    className={cn(
                      "mt-8 inline-flex min-h-10 w-full items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold tracking-tight",
                      plan.popular
                        ? "bg-accent text-on-accent"
                        : "bg-surface text-ink",
                    )}
                  >
                    {plan.cta.label}
                  </span>
                </Link>
              </RevealItem>
            );
          })}
        </RevealGroup>
      </Container>
    </section>
  );
}
