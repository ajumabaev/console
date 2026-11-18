import { PhoneMock } from "@/components/landing/phone-mock";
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
    <section className="storebox-section flex items-center bg-canvas pt-[var(--header-h)]">
      <Container className="w-full py-8 sm:py-12 lg:py-16">
        <div className="grid items-center gap-8 sm:gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="mx-auto w-full max-w-xl text-center lg:mx-0 lg:text-left">
            <h1 className="font-display text-[1.75rem] font-bold tracking-tight text-ink sm:text-4xl lg:text-[2.75rem] lg:leading-[1.15]">
              {content.title.before}
              <span className="text-accent">{content.title.accent}</span>
            </h1>

            <p className="mt-4 text-base leading-relaxed text-muted sm:mt-6 sm:text-lg">
              {content.subtitle}
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:mt-10 sm:flex-row sm:items-center sm:justify-center lg:justify-start">
              <Button
                href={resolveHref(content.primaryCta.href, locale)}
                variant="primary"
                className={heroCtaClass}
              >
                {content.primaryCta.label}
              </Button>
              <Button
                href={resolveHref(content.secondaryCta.href, locale)}
                variant="outline"
                className={heroCtaClass}
              >
                {content.secondaryCta.label}
              </Button>
            </div>
          </div>

          <div className="flex justify-center overflow-visible lg:justify-end">
            <PhoneMock mock={content.mock} />
          </div>
        </div>
      </Container>
    </section>
  );
}
