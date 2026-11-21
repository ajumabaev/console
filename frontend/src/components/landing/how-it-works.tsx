import { DashboardMock } from "@/components/landing/dashboard-mock";
import { Reveal, RevealGroup, RevealItem } from "@/components/landing/reveal";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import type { LandingContent } from "@/types/landing";

type HowItWorksProps = {
  content: LandingContent["howItWorks"];
};

export function HowItWorks({ content }: HowItWorksProps) {
  return (
    <section
      id={content.id}
      className="storebox-section flex items-center bg-canvas py-12 sm:py-20"
    >
      <Container className="w-full">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.45fr)] lg:gap-12">
          <div>
            <Reveal>
              <SectionHeading align="left" className="max-w-md">
                {content.headline}
              </SectionHeading>
            </Reveal>

            <RevealGroup stagger={0.06} className="mt-8 space-y-5 sm:mt-14 sm:space-y-6">
              {content.steps.map((step) => (
                <RevealItem key={step.n} className="flex gap-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-on-accent">
                    {step.n}
                  </span>
                  <div>
                    <h3 className="font-display text-base font-semibold tracking-tight text-ink">
                      {step.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted">
                      {step.description}
                    </p>
                  </div>
                </RevealItem>
              ))}
            </RevealGroup>
          </div>

          <Reveal variant="scale" className="min-w-0">
            <DashboardMock mock={content.dashboardMock} />
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
