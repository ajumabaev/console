import type { LegalBundle } from "@/types/document";

import { PLATFORM_OPERATOR, platformContactBlock } from "@/content/legal/operator";

const UPDATED = PLATFORM_OPERATOR.legalUpdated;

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
        "Public offer to use the StoreBox platform. By registering or creating a store you accept these terms.",
      updated: UPDATED,
      sections: [
        {
          heading: "Operator and subject",
          paragraphs: [
            ...platformContactBlock("en"),
            "StoreBox is software (SaaS) for a storefront, catalog, order intake, and related features, including via a Telegram Mini App. The service is provided as available under your selected plan.",
          ],
        },
        {
          heading: "Acceptance",
          paragraphs: [
            "Registration, phone verification (SMS), creating a store, or otherwise using the dashboard while this offer is linked constitutes acceptance under the laws of the Republic of Uzbekistan.",
            "If you do not agree, do not register or use StoreBox.",
          ],
        },
        {
          heading: "Roles",
          paragraphs: [
            "The StoreBox operator is not the seller of goods to your customers and does not arrange delivery (including courier calls).",
            "You are the merchant: responsible for goods, prices, descriptions, payment between you and buyers, handover/courier, returns, taxes, and buyer claims.",
            "Address and pickup fields in the storefront pass data to you; you arrange courier or pickup yourself.",
          ],
        },
        {
          heading: "Account and security",
          paragraphs: [
            "Registration uses name, phone, password; email may be collected. You are responsible for account access and actions under your account.",
            "You must not share access, bypass security, or misuse the platform.",
          ],
        },
        {
          heading: "Plans and platform billing",
          paragraphs: [
            "Paid plans are charged at the price shown at checkout. StoreBox fees may be paid via inPAY and related channels.",
            "Plan fees are generally non-refundable except where required by law. An unpaid or expired plan may limit features.",
          ],
        },
        {
          heading: "Prohibited use",
          paragraphs: [
            "It is forbidden to sell goods or services restricted or banned under Uzbekistan law (weapons, narcotics, forged documents, pirated content, etc.).",
            "Violations may lead to immediate suspension without refund of plan fees.",
          ],
        },
        {
          heading: "Content and licence",
          paragraphs: [
            "You retain rights to content you upload and grant the operator a non-exclusive licence to host and display it for your store.",
            "You warrant that content does not infringe third-party rights.",
          ],
        },
        {
          heading: "Buyer data",
          paragraphs: [
            "For orders in your store you determine purposes of buyer personal data; StoreBox processes it as a technical processor on your instructions.",
            "You must comply with data protection law and publish a clear policy for buyers in your storefront.",
          ],
        },
        {
          heading: "Limitation of liability",
          paragraphs: [
            "The operator is not liable for outages of Telegram, buyer payment systems, map providers, or networks beyond reasonable control.",
            "Liability to you is limited to fees paid for StoreBox for the last paid period unless mandatory law says otherwise.",
          ],
        },
        {
          heading: "Changes and governing law",
          paragraphs: [
            "We may update this offer; the date on this page is the current version. Continued use after an update means acceptance.",
            "Law of the Republic of Uzbekistan applies. Disputes are resolved in court as provided by law.",
          ],
        },
        {
          heading: "Contact",
          paragraphs: [
            `Questions: ${PLATFORM_OPERATOR.email} or Telegram ${PLATFORM_OPERATOR.telegramHandle}.`,
          ],
        },
      ],
    },
    privacy: {
      slug: "privacy",
      title: "Privacy policy",
      intro: "How the StoreBox operator processes merchants’ data and data passing through the platform.",
      updated: UPDATED,
      sections: [
        {
          heading: "Controller",
          paragraphs: platformContactBlock("en"),
        },
        {
          heading: "Data we process",
          paragraphs: [
            "Seller account: name, phone, email (if provided), password hash, store settings.",
            "Store content: catalog, prices, media, delivery and payment settings, Telegram bot data.",
            "Buyer orders in your stores: order lines, amounts, payment method, address or pickup point — passed to you as merchant.",
            "StoreBox billing: plan payment facts and payment references.",
            "Technical data: IP, device type, session cookies, security logs, aggregated dashboard analytics.",
          ],
        },
        {
          heading: "Purposes",
          paragraphs: [
            "To provide and maintain StoreBox, registration (including SMS codes), billing, abuse prevention, support, product improvement, and legal compliance.",
          ],
        },
        {
          heading: "Processors",
          paragraphs: [
            "Data may be shared only to run the service: VPS hosting, Cloudflare (CDN/WAF), USMS (SMS OTP), inPAY (plan payments), Telegram (bot/Mini App), Yandex (address suggest/geocode for storefronts — not delivery).",
            "We do not sell personal data. Order data is visible to the merchant who owns the store.",
          ],
        },
        {
          heading: "Retention",
          paragraphs: [
            "We keep data while the account is active and as required for tax, contract, and disputes, then delete or anonymise.",
          ],
        },
        {
          heading: "Your rights",
          paragraphs: [
            `You may request access, correction, or deletion: ${PLATFORM_OPERATOR.email} or Telegram ${PLATFORM_OPERATOR.telegramHandle}.`,
          ],
        },
        {
          heading: "Security",
          paragraphs: [
            "We use organisational and technical measures: HTTPS, secret separation, logs that redact sensitive fields.",
          ],
        },
      ],
    },
    cookies: {
      slug: "cookies",
      title: "Cookie notice",
      intro: "Cookies and local storage on storebox.com.uz and the seller dashboard.",
      updated: UPDATED,
      sections: [
        {
          heading: "Essential cookies",
          paragraphs: [
            "Locale (`storebox-locale`), JWT session (`storebox_access`, `storebox_refresh`), companion session cookie (`storebox-session`).",
            "Sign-in and the dashboard do not work without them.",
          ],
        },
        {
          heading: "Controls",
          paragraphs: [
            "You can clear cookies in the browser; you will need to sign in again. We do not use third-party advertising cookies on the platform.",
          ],
        },
        {
          heading: "Related",
          paragraphs: [`See the Privacy policy. Questions: ${PLATFORM_OPERATOR.email}.`],
        },
      ],
    },
  },
};