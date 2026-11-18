import type { LegalBundle } from "@/types/document";

export const legalEn: LegalBundle = {
  ui: {
    eyebrow: "Legal",
    updatedLabel: "Last updated",
    relatedLabel: "Related",
    backHome: "Back to home",
  },
  docs: {
    terms: {
      slug: "terms",
      title: "Terms of use",
      intro:
        "Public offer of StoreBox. By creating a store or using the platform you accept these terms in full.",
      updated: "2026-11-18",
      sections: [
        {
          heading: "Acceptance of the offer",
          paragraphs: [
            "Clicking “Create store” (or otherwise using the service) while a link to this offer is shown constitutes full acceptance of these terms by conclusive action under the applicable law of the Republic of Uzbekistan.",
            "If you do not agree, do not register or use StoreBox.",
          ],
        },
        {
          heading: "StoreBox is only an IT platform (software provider)",
          paragraphs: [
            "StoreBox provides software for a storefront and for receiving order requests (including via Telegram). It is not the seller of goods and is not a party to purchase contracts between a store and its customers.",
            "StoreBox is not responsible for product quality, availability, descriptions, delivery, returns, or any customer claims against the store.",
          ],
        },
        {
          heading: "Money and taxes are the merchant’s responsibility",
          paragraphs: [
            "All settlements between a store and its customers happen directly — through the store’s own details or payment tools (the merchant’s acquiring).",
            "The store owner alone is responsible for tax payment, paperwork, and compliance with the laws of the Republic of Uzbekistan.",
          ],
        },
        {
          heading: "Prohibited content",
          paragraphs: [
            "It is forbidden to sell goods or services that are restricted or prohibited under Uzbekistan law, including weapons, narcotics, forged documents, pirated content, and other banned categories.",
            "Violations result in immediate account suspension without refund of plan fees or related charges.",
          ],
        },
        {
          heading: "Plans and payments",
          paragraphs: [
            "Paid plans are billed according to the pricing shown at purchase. Fees are generally non-refundable except where required by law.",
          ],
        },
        {
          heading: "Contact",
          paragraphs: [
            "Questions about this offer: hello@storebox.uz.",
          ],
        },
      ],
    },
    privacy: {
      slug: "privacy",
      title: "Privacy policy",
      intro:
        "This policy explains what personal data StoreBox processes, why we process it, and the choices available to you.",
      updated: "2026-11-18",
      sections: [
        {
          heading: "Data we process",
          paragraphs: [
            "Account data (name, email, phone), store settings, catalog content you upload, and order details submitted through your bot.",
            "Technical data such as device type, IP address, and approximate location may be processed to keep the service secure and reliable.",
          ],
        },
        {
          heading: "Purposes",
          paragraphs: [
            "We process data to provide the platform, process orders, support merchants, improve product quality, and meet legal obligations.",
          ],
        },
        {
          heading: "Sharing",
          paragraphs: [
            "We do not sell personal data. Limited sharing may occur with infrastructure providers (hosting, email, analytics) under contracts that protect the data.",
            "Order data is visible to the merchant who operates the store where the order was placed.",
          ],
        },
        {
          heading: "Retention",
          paragraphs: [
            "We keep data for as long as your account is active and as needed for legal, tax, or dispute purposes, then delete or anonymize it.",
          ],
        },
        {
          heading: "Your rights",
          paragraphs: [
            "You may request access, correction, or deletion of personal data where applicable. Contact hello@storebox.uz.",
          ],
        },
      ],
    },
    cookies: {
      slug: "cookies",
      title: "Cookie notice",
      intro:
        "This notice describes cookies and similar technologies used on the StoreBox website and dashboard.",
      updated: "2026-11-18",
      sections: [
        {
          heading: "What we use",
          paragraphs: [
            "Essential cookies keep you signed in, remember locale preference, and protect the session.",
            "Optional analytics cookies help us understand product usage in aggregate. They are used only where permitted.",
          ],
        },
        {
          heading: "Control",
          paragraphs: [
            "You can clear or block cookies in your browser. Essential cookies are required for core features to work.",
          ],
        },
        {
          heading: "More information",
          paragraphs: [
            "See also our Privacy policy. Questions: hello@storebox.uz.",
          ],
        },
      ],
    },
  },
};
