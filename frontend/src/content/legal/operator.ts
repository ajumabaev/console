/** Platform operator — single source for landing legal docs (merchant-facing). */

export const PLATFORM_OPERATOR = {
  fullName: "Жумабаев Асадбек",
  fullNameEn: "Asadbek Jumabaev",
  fullNameUz: "Jumabaev Asadbek",
  legalStatusRu: "самозанятый",
  legalStatusEn: "self-employed sole proprietor",
  legalStatusUz: "yakka tartibdagi tadbirkor",
  pinfl: "50906087340024",
  email: "asadbek@jumabaev.com",
  telegramHandle: "@asadbek_d1v",
  telegramUrl: "https://t.me/asadbek_d1v",
  siteUrl: "https://storebox.com.uz",
  legalUpdated: "2026-11-22",
} as const;

export function platformContactBlock(locale: "ru" | "en" | "uz"): string[] {
  const name =
    locale === "ru"
      ? PLATFORM_OPERATOR.fullName
      : locale === "uz"
        ? PLATFORM_OPERATOR.fullNameUz
        : PLATFORM_OPERATOR.fullNameEn;
  const status =
    locale === "ru"
      ? PLATFORM_OPERATOR.legalStatusRu
      : locale === "uz"
        ? PLATFORM_OPERATOR.legalStatusUz
        : PLATFORM_OPERATOR.legalStatusEn;
  if (locale === "ru") {
    return [
      `Оператор сервиса StoreBox: ${name}, ${status}.`,
      `ПИНФЛ: ${PLATFORM_OPERATOR.pinfl}.`,
      `Сайт: ${PLATFORM_OPERATOR.siteUrl}.`,
      `Email: ${PLATFORM_OPERATOR.email}.`,
      `Telegram: ${PLATFORM_OPERATOR.telegramHandle} (${PLATFORM_OPERATOR.telegramUrl}).`,
    ];
  }
  if (locale === "uz") {
    return [
      `StoreBox xizmati operatori: ${name}, ${status}.`,
      `JShShIR (PINFL): ${PLATFORM_OPERATOR.pinfl}.`,
      `Sayt: ${PLATFORM_OPERATOR.siteUrl}.`,
      `Email: ${PLATFORM_OPERATOR.email}.`,
      `Telegram: ${PLATFORM_OPERATOR.telegramHandle} (${PLATFORM_OPERATOR.telegramUrl}).`,
    ];
  }
  return [
    `StoreBox operator: ${name}, ${status}.`,
    `PINFL: ${PLATFORM_OPERATOR.pinfl}.`,
    `Website: ${PLATFORM_OPERATOR.siteUrl}.`,
    `Email: ${PLATFORM_OPERATOR.email}.`,
    `Telegram: ${PLATFORM_OPERATOR.telegramHandle} (${PLATFORM_OPERATOR.telegramUrl}).`,
  ];
}