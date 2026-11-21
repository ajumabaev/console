import { Bell, Bot, LayoutGrid, BarChart3 } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Reveal, RevealGroup, RevealItem } from "@/components/landing/reveal";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { cn } from "@/lib/cn";
import type { FeatureIcon, LandingContent } from "@/types/landing";

type FeaturesProps = {
  content: LandingContent["features"];
};

const iconMap: Record<FeatureIcon, LucideIcon> = {
  bot: Bot,
  "layout-grid": LayoutGrid,
  bell: Bell,
  chart: BarChart3,
};

export function Features({ content }: FeaturesProps) {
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
          stagger={0.05}
          className="mt-10 grid grid-cols-1 sm:mt-16 sm:grid-cols-2"
        >
          {content.items.map((item, index) => {
            const Icon = iconMap[item.icon] ?? Bot;
            const isLeftCol = index % 2 === 0;
            const isTopRow = index < 2;
            const isLast = index === content.items.length - 1;

            return (
              <RevealItem
                key={item.title}
                as="article"
                className={cn(
                  "flex flex-col gap-3 py-8 sm:px-8 sm:py-10",
                  !isLast && "max-sm:border-b max-sm:border-border",
                  isTopRow && "sm:border-b sm:border-border",
                  isLeftCol && "sm:border-r sm:border-border",
                )}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-inset text-accent">
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <h3 className="font-display text-base font-semibold tracking-tight text-ink">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-muted">{item.description}</p>
              </RevealItem>
            );
          })}
        </RevealGroup>
      </Container>
    </section>
  );
}
