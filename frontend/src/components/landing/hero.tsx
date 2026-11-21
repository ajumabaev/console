import { HeroAtmosphere } from "@/components/landing/hero-atmosphere";
import { PhoneMock } from "@/components/landing/phone-mock";
import { Reveal, RevealGroup, RevealItem } from "@/components/landing/reveal";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { resolveHref } from "@/lib/href";
import type { LandingContent, Locale } from "@/types/landing";

type HeroProps = {
  content: LandingContent["hero"];
  locale: Locale;
};

const heroCtaClass =
  "min-h-11 w-full px-6 py-3 text-sm sm:min-h-12 sm:w-auto sm:px-7 sm:text-base";

export function Hero({ content, locale }: HeroProps) {
  return (
    <section className="storebox-section landing-hero relative flex items-center overflow-hidden bg-canvas pt-[var(--header-h)] text-ink dark:bg-[#05070A] dark:text-white">
      <HeroAtmosphere className="pointer-events-none absolute inset-0 h-full w-full" />

      <Container className="relative z-10 w-full py-8 sm:py-12 lg:py-16">
        <div className="grid items-center gap-8 sm:gap-10 lg:grid-cols-2 lg:gap-16">
          <RevealGroup
            immediate
            stagger={0.06}
            className="mx-auto w-full max-w-xl text-center lg:mx-0 lg:text-left"
          >
            <RevealItem>
              <h1 className="font-display text-[1.75rem] font-bold tracking-tight text-ink dark:text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.15]">
                {content.title.before}
                <span className="text-accent dark:text-[#60A5FA]">
                  {content.title.accent}
                </span>
              </h1>
            </RevealItem>

            <RevealItem>
              <p className="mt-4 text-base leading-relaxed text-muted dark:text-zinc-300 sm:mt-6 sm:text-lg">
                {content.subtitle}
              </p>
            </RevealItem>

            <RevealItem>
              <div className="mt-7 flex flex-col gap-3 sm:mt-10 sm:flex-row sm:items-center sm:justify-center lg:justify-start">
                <Button
                  href={resolveHref(content.primaryCta.href, locale)}
                  variant="primary"
                  className={`${heroCtaClass} dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-100`}
                >
                  {content.primaryCta.label}
                </Button>
                <Button
                  href={resolveHref(content.secondaryCta.href, locale)}
                  variant="outline"
                  className={`${heroCtaClass} dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10`}
                >
                  {content.secondaryCta.label}
                </Button>
              </div>
            </RevealItem>
          </RevealGroup>

          <Reveal immediate variant="right" delay={0.1} className="flex justify-center overflow-visible lg:justify-end">
            <PhoneMock mock={content.mock} />
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
