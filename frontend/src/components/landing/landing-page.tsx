import { AnchorScroll } from "@/components/landing/anchor-scroll";
import { Faq } from "@/components/landing/faq";
import { Features } from "@/components/landing/features";
import { Footer } from "@/components/landing/footer";
import { Header } from "@/components/landing/header";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Pricing } from "@/components/landing/pricing";
import { localizePath } from "@/lib/locale";
import type { LandingContent, Locale } from "@/types/landing";

type LandingPageProps = {
  content: LandingContent;
  locale: Locale;
};

export function LandingPage({ content, locale }: LandingPageProps) {
  const homeHref = localizePath("/", locale);

  return (
    <>
      <AnchorScroll />
      <Header content={content.header} homeHref={homeHref} locale={locale} />
      <main>
        <Hero content={content.hero} locale={locale} />
        <Features content={content.features} />
        <HowItWorks content={content.howItWorks} />
        <Pricing content={content.pricing} locale={locale} />
        <Faq content={content.faq} finalCta={content.finalCta} locale={locale} />
      </main>
      <Footer
        content={content.footer}
        logoAlt={content.header.logoAlt}
        homeHref={homeHref}
        locale={locale}
      />
    </>
  );
}
