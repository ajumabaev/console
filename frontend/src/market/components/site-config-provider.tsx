"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import { DEFAULT_CONTACT, type ContactChannels } from "@/market/lib/contact";
import type { FxRates } from "@/market/lib/format";
import type { PaymentMethodAvailability } from "@/market/lib/payment-methods";
import { resolvePaymentMethods } from "@/market/lib/payment-methods";

export type AuthFlags = {
  googleLogin: boolean;
  appleLogin: boolean;
  emailLogin: boolean;
  phoneLogin: boolean;
  googleClientId: string;
  appleClientId: string;
};

export const DEFAULT_AUTH: AuthFlags = {
  googleLogin: false,
  appleLogin: false,
  emailLogin: false,
  phoneLogin: false,
  googleClientId: "",
  appleClientId: "",
};

export const DEFAULT_RATES: FxRates = {
  usd_uzs: 12500,
  usd_eur: 0.92,
};

type SiteConfigValue = {
  contact: ContactChannels;
  copy: Record<string, string>;
  auth: AuthFlags;
  defaultCurrency: string;
  rates: FxRates;
  telegramBotUsername: string;
  communityUrl: string;
  maintenance: boolean;
  paymentMethods: PaymentMethodAvailability[];
  yandexMapsApiKey: string;
  yandexPlacesConfigured: boolean;
};

const SiteConfigContext = createContext<SiteConfigValue>({
  contact: DEFAULT_CONTACT,
  copy: {},
  auth: DEFAULT_AUTH,
  defaultCurrency: "UZS",
  rates: DEFAULT_RATES,
  telegramBotUsername: "",
  communityUrl: "",
  maintenance: false,
  paymentMethods: resolvePaymentMethods(null),
  yandexMapsApiKey: "",
  yandexPlacesConfigured: false,
});

type SiteConfigUpdateContext = (patch: Partial<SiteConfigValue>) => void;

const SiteConfigUpdateContext = createContext<SiteConfigUpdateContext | null>(null);

export function SiteConfigProvider({
  contact = DEFAULT_CONTACT,
  copy = {},
  auth = DEFAULT_AUTH,
  defaultCurrency = "UZS",
  rates = DEFAULT_RATES,
  telegramBotUsername = "",
  communityUrl = "",
  maintenance = false,
  paymentMethods = resolvePaymentMethods(null),
  yandexMapsApiKey = "",
  yandexPlacesConfigured = false,
  children,
}: Partial<SiteConfigValue> & { children: ReactNode }) {
  const [value, setValue] = useState<SiteConfigValue>({
    contact,
    copy,
    auth,
    defaultCurrency,
    rates,
    telegramBotUsername,
    communityUrl,
    maintenance,
    paymentMethods,
    yandexMapsApiKey,
    yandexPlacesConfigured,
  });

  const update = useCallback((patch: Partial<SiteConfigValue>) => {
    setValue((prev) => ({ ...prev, ...patch }));
  }, []);

  const ctx = useMemo(() => value, [value]);

  return (
    <SiteConfigUpdateContext.Provider value={update}>
      <SiteConfigContext.Provider value={ctx}>{children}</SiteConfigContext.Provider>
    </SiteConfigUpdateContext.Provider>
  );
}

export function useSiteConfig() {
  return useContext(SiteConfigContext);
}

export function useSiteConfigUpdater(): SiteConfigUpdateContext {
  const ctx = useContext(SiteConfigUpdateContext);
  if (!ctx) {
    throw new Error("useSiteConfigUpdater must be used within SiteConfigProvider");
  }
  return ctx;
}
