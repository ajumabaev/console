import type { FaqItem, LegalDoc, CareNotice } from "@/market/lib/legal-types";

const UPDATED = "22 November 2026";

export const enFaqIntro =
  "Short answers about ordering in this Telegram shop. See Contact for more.";

export const enFaqItems: FaqItem[] = [
  {
    id: "orders",
    question: "How do I place an order?",
    answer:
      "Open the shop in Telegram, add products to the cart, and check out. Sign in with Telegram if asked, choose how to receive the order, and pay if enabled.",
  },
  {
    id: "payment",
    question: "How do I pay?",
    answer:
      "If the shop enabled Click, Payme, or card payment, you pay when confirming the order. Unpaid orders may cancel when the payment window ends.",
  },
  {
    id: "pickup",
    question: "Pickup at a point",
    answer:
      "If self-pickup is available, choose a pickup point. The seller will tell you when the order is ready. Handover is organised by the seller.",
  },
  {
    id: "courier",
    question: "Courier delivery",
    answer:
      "You enter a delivery address (usually Tashkent, on map/search). The seller calls the courier and agrees timing and delivery cost — the storefront only sends the address to the seller.",
  },
  {
    id: "contact",
    question: "How to reach the shop?",
    answer: "Contact in the menu: seller Telegram, email, or phone.",
  },
];

export const enShippingNotice: CareNotice = {
  paragraphs: [
    "Receiving options depend on the shop: pickup point and/or courier address.",
    "The seller organises handover and courier — not the storefront operator.",
    "Ask the shop about delivery time and cost before or after checkout.",
  ],
};

export const enTerms: LegalDoc = {
  intro: "Terms for this shop in Telegram and on the web. By placing an order you agree.",
  updated: UPDATED,
  sections: [
    {
      heading: "Who we are",
      paragraphs: [
        "Goods are sold by the owner of this shop (merchant). Name and contacts are in Contact and About.",
        "Questions about orders go to the seller via Contact.",
      ],
    },
    {
      heading: "Pickup and courier",
      paragraphs: [
        "Pickup: choose a point if available. Readiness and handover are the seller’s responsibility.",
        "Courier: you provide an address. The seller arranges the courier. This storefront is not a delivery company.",
      ],
    },
    {
      heading: "Orders and payment",
      paragraphs: [
        "An order is an offer to buy. The seller confirms after successful payment when payment is required.",
        "Payment methods appear only if the seller enabled them.",
      ],
    },
    {
      heading: "Returns",
      paragraphs: ["Returns and quality claims are handled with the seller. Mandatory consumer rights under Uzbek law apply."],
    },
    {
      heading: "Changes",
      paragraphs: ["The seller may update these terms. The date above is the latest version."],
    },
  ],
};

export const enPrivacy: LegalDoc = {
  intro: "How the seller of this shop processes buyers’ personal data.",
  updated: UPDATED,
  sections: [
    {
      heading: "Controller",
      paragraphs: [
        "The seller running this shop is the controller. Contact them via the Contact page.",
      ],
    },
    {
      heading: "Data",
      paragraphs: [
        "Profile, order contents, payment status, delivery address or pickup point, recipient details.",
        "Cookies/local storage for language and checkout drafts. First-party usage events without ad trackers.",
      ],
    },
    {
      heading: "Sharing",
      paragraphs: [
        "Telegram (Mini App), payment providers you use at checkout, hosting, address suggest/geocode (e.g. Yandex — address input only). No courier integrators through the storefront.",
      ],
    },
    {
      heading: "Rights",
      paragraphs: ["Ask the seller via Contact to correct or delete data where applicable."],
    },
  ],
};

export const enCookies: LegalDoc = {
  intro: "Cookies and local storage in this shop. Part of the Privacy policy.",
  updated: UPDATED,
  sections: [
    {
      heading: "What we use",
      paragraphs: [
        "Locale cookie, auth session cookies on web, local drafts for cart, address, and pickup on this device.",
        "No third-party advertising cookies.",
      ],
    },
    {
      heading: "Your choices",
      paragraphs: ["Clear site data in the browser or Telegram WebView may sign you out and reset language."],
    },
  ],
};