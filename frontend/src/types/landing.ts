export type AnchorId = "features" | "overview" | "pricing" | "questions";

export type Locale = "en" | "ru" | "uz";

export type ThemeMode = "light" | "dark";

export type ThemePreference = "system" | ThemeMode;

export type FeatureIcon = "bot" | "layout-grid" | "bell" | "chart";

export type LandingContent = {
  meta: { title: string; description: string; siteUrl: string };
  header: {
    logoAlt: string;
    nav: Array<{ id: AnchorId; label: string; href: `#${AnchorId}` }>;
    login: { label: string; href: string };
    cta: { label: string; href: string };
  };
  hero: {
    title: { before: string; accent: string };
    subtitle: string;
    primaryCta: { label: string; href: string };
    secondaryCta: { label: string; href: string };
    mock: {
      botName: string;
      onlineLabel: string;
      cartLabel: string;
      products: Array<{ name: string; price: string; image: string }>;
      toast: { text: string; amount: string };
    };
  };
  features: {
    id: "features";
    headline: string;
    items: Array<{ icon: FeatureIcon; title: string; description: string }>;
  };
  howItWorks: {
    id: "overview";
    headline: string;
    steps: Array<{ n: 1 | 2 | 3; title: string; description: string }>;
    dashboardMock: {
      pageTitle: string;
      periodLabel: string;
      sidebar: Array<{ label: string; badge?: string }>;
      ordersLabel: string;
      ordersValue: string;
      ordersDelta: string;
      salesLabel: string;
      salesValue: string;
      salesDelta: string;
      customersLabel: string;
      customersValue: string;
      customersDelta: string;
      chartTitle: string;
      statusTitle: string;
      status: Array<{
        label: string;
        value: string;
        tone: "accent" | "muted" | "success";
      }>;
    };
  };
  pricing: {
    id: "pricing";
    headline: string;
    popularLabel: string;
    currencySuffix: string;
    freeLabel: string;
    plans: Array<{
      id: "start" | "business" | "pro";
      name: string;
      /** Integer UZS string; use "0" for free trial. */
      priceAmount: string;
      currency: "UZS";
      /** e.g. "14 days", "mo", "one-time" */
      period: string;
      popular?: boolean;
      features: string[];
      cta: { label: string; href: string };
    }>;
  };
  faq: {
    id: "questions";
    headline: string;
    items: Array<{ id: string; question: string; answer: string }>;
  };
  finalCta: {
    headline: string;
    cta: { label: string; href: string };
  };
  footer: {
    tagline: string;
    columnTitles: { product: string; help: string; contact: string };
    columns: {
      product: Array<{ label: string; href: string }>;
      help: Array<{ label: string; href: string }>;
      contact: Array<{
        channel: "phone" | "telegram" | "email";
        label: string;
        href: string;
      }>;
    };
    legal: {
      copyright: string;
      termsLabel: string;
      privacyLabel: string;
      cookiesLabel: string;
      terms: string;
      privacy: string;
      cookies: string;
    };
  };
};
