import type { LandingContent } from "@/types/landing";

export const landingEn: LandingContent = {
  meta: {
    title: "StoreBox: Telegram store platform",
    description:
      "List your products and accept orders automatically. Launch your own Telegram store in minutes.",
    siteUrl: "https://storebox.com.uz",
  },
  header: {
    logoAlt: "StoreBox",
    nav: [
      { id: "overview", label: "Overview", href: "#overview" },
      { id: "pricing", label: "Pricing", href: "#pricing" },
      { id: "questions", label: "Questions", href: "#questions" },
    ],
    login: { label: "Sign in", href: "/login" },
    cta: { label: "Get started", href: "/login" },
  },
  hero: {
    title: {
      before: "Your own ",
      accent: "Telegram store for business",
    },
    subtitle: "List your products and accept orders automatically",
    primaryCta: { label: "Create store", href: "/login" },
    secondaryCta: { label: "How it works", href: "#overview" },
    mock: {
      botName: "MyShop bot",
      onlineLabel: "online",
      cartLabel: "Cart (2)",
      products: [
        { name: "Headphones", price: "450 000 UZS", image: "/images/landing/headphones.jpg" },
        { name: "Watch", price: "890 000 UZS", image: "/images/landing/watch.jpg" },
        { name: "Hoodie", price: "320 000 UZS", image: "/images/landing/hoodie.jpg" },
        { name: "Sneakers", price: "1 200 000 UZS", image: "/images/landing/sneakers.jpg" },
      ],
      toast: { text: "New order", amount: "2 097 000 UZS" },
    },
  },
  features: {
    id: "features",
    headline: "We simplify selling",
    items: [
      {
        icon: "bot",
        title: "Personal bot",
        description:
          "A Telegram bot under your brand. Customers order directly.",
      },
      {
        icon: "layout-grid",
        title: "Product catalog",
        description:
          "A clear catalog with photos, prices, and descriptions. Filters and categories included.",
      },
      {
        icon: "bell",
        title: "Automatic orders",
        description:
          "Instant alerts for every order. Manage statuses in one place.",
      },
      {
        icon: "chart",
        title: "Dashboard",
        description: "Sales, inventory, and customer stats in one panel.",
      },
    ],
  },
  howItWorks: {
    id: "overview",
    headline: "Launch your store in just 3 steps",
    steps: [
      {
        n: 1,
        title: "Set up your store",
        description: "Enter store details and add products",
      },
      {
        n: 2,
        title: "Get a Telegram bot",
        description: "A ready bot is created automatically, share and sell",
      },
      {
        n: 3,
        title: "Accept orders",
        description: "When a customer orders, you get a notification",
      },
    ],
    dashboardMock: {
      pageTitle: "Home",
      periodLabel: "Last 30 days",
      sidebar: [
        { label: "Home" },
        { label: "Orders", badge: "12" },
        { label: "Products" },
        { label: "Catalog" },
        { label: "Customers" },
        { label: "Analytics" },
        { label: "Settings" },
      ],
      ordersLabel: "Total orders",
      ordersValue: "247",
      ordersDelta: "+12%",
      salesLabel: "Sales",
      salesValue: "980K UZS",
      salesDelta: "+18%",
      customersLabel: "Customers",
      customersValue: "186",
      customersDelta: "+9%",
      chartTitle: "Sales dynamics",
      statusTitle: "Order status",
      status: [
        { label: "New", value: "12", tone: "accent" },
        { label: "In progress", value: "8", tone: "muted" },
        { label: "Completed", value: "227", tone: "success" },
      ],
    },
  },
  pricing: {
    id: "pricing",
    headline: "Choose the plan that fits",
    popularLabel: "Most popular",
    currencySuffix: "UZS",
    freeLabel: "Free",
    plans: [
      {
        id: "start",
        name: "Start",
        priceAmount: "0",
        currency: "UZS",
        period: "14 days",
        features: [
          "Branded Telegram bot",
          "Up to 50 products",
          "Orders panel",
          "Basic stats",
        ],
        cta: { label: "Start", href: "/dashboard" },
      },
      {
        id: "business",
        name: "Business",
        priceAmount: "100000",
        currency: "UZS",
        period: "mo",
        popular: true,
        features: [
          "Multiple stores",
          "Unlimited products",
          "Advanced analytics",
          "Priority support",
        ],
        cta: { label: "Choose", href: "/dashboard" },
      },
      {
        id: "pro",
        name: "Custom",
        priceAmount: "5000000",
        currency: "UZS",
        period: "one-time",
        features: [
          "Fully custom setup",
          "Solution under your brand",
          "Integrations and migration",
          "Post-launch support",
        ],
        cta: { label: "Contact us", href: "https://t.me/asadbek_d1v" },
      },
    ],
  },
  faq: {
    id: "questions",
    headline: "Frequently asked questions",
    items: [
      {
        id: "what-is-storebox",
        question: "What is StoreBox?",
        answer:
          "StoreBox is a platform for selling products via Telegram. You create a catalog, the bot runs automatically, and orders land in the dashboard.",
      },
      {
        id: "how-create",
        question: "How do I create a Telegram store?",
        answer:
          "Sign up, fill in store settings, and add products. Your bot will be ready in minutes.",
      },
      {
        id: "tech-skills",
        question: "Do I need technical skills?",
        answer:
          "No. The interface is simple, no coding required. Manage the bot and catalog from the dashboard.",
      },
      {
        id: "where-orders",
        question: "Where do orders go?",
        answer:
          "All orders appear in the management dashboard. Optional Telegram notifications can be enabled too.",
      },
    ],
  },
  finalCta: {
    headline: "Create your Telegram store today",
    cta: { label: "Get started", href: "/login" },
  },
  footer: {
    tagline: "A modern way to sell through Telegram",
    columnTitles: {
      product: "Product",
      help: "Help",
      contact: "Contact",
    },
    columns: {
      product: [
        { label: "Overview", href: "#overview" },
        { label: "Pricing", href: "#pricing" },
        { label: "Questions", href: "#questions" },
      ],
      help: [
        { label: "Questions", href: "#questions" },
        { label: "Get started", href: "/login" },
        { label: "Support", href: "https://t.me/asadbek_d1v" },
      ],
      contact: [
        {
          channel: "phone",
          label: "+998 87 848 81 48",
          href: "tel:+998878488148",
        },
        {
          channel: "telegram",
          label: "@asadbek_d1v",
          href: "https://t.me/asadbek_d1v",
        },
        {
          channel: "email",
          label: "asadbek@jumabaev.com",
          href: "mailto:asadbek@jumabaev.com",
        },
      ],
    },
    legal: {
      copyright: "© 2026 StoreBox",
      termsLabel: "Terms of use",
      privacyLabel: "Privacy policy",
      cookiesLabel: "Cookie notice",
      terms: "/terms",
      privacy: "/privacy",
      cookies: "/cookies",
    },
  },
};
