"use client";

import { useEffect } from "react";

import { useSiteConfigUpdater } from "@/market/components/site-config-provider";
import { apiFetch } from "@/market/lib/api";
import type { PublicConfig } from "@/market/lib/catalog";
import { authFlagsFromConfig, fxRatesFromConfig } from "@/market/lib/catalog";
import { contactFromCopy } from "@/market/lib/contact";
import { resolvePaymentMethods } from "@/market/lib/payment-methods";
import { useClientLocale } from "@/market/lib/use-client-locale";

/**
 * Client bootstrap for store config — keeps shop RSC layout light (Telegram soft-nav).
 */
export function SiteConfigLoader() {
  const { locale } = useClientLocale();
  const update = useSiteConfigUpdater();

  useEffect(() => {
    let active = true;
    void apiFetch<PublicConfig>("/public/config", { skipAuthRefresh: true })
      .then((config) => {
        if (!active || !config) return;
        update({
          contact: contactFromCopy(config.copy || {}),
          copy: config.copy || {},
          auth: authFlagsFromConfig(config),
          defaultCurrency: (config.default_currency || "UZS").toUpperCase(),
          rates: fxRatesFromConfig(config),
          telegramBotUsername: (config.telegram_bot_username || "").trim(),
          communityUrl: (config.community_url || "").trim(),
          maintenance: Boolean(config.maintenance),
          paymentMethods: resolvePaymentMethods(config),
          yandexMapsApiKey: (config.yandex_maps_api_key || "").trim(),
          yandexPlacesConfigured: Boolean(config.yandex_places_configured),
        });
      })
      .catch(() => {
        /* AuthProvider + StatusPage handle hard maintenance; defaults are enough for first paint */
      });
    return () => {
      active = false;
    };
  }, [locale, update]);

  return null;
}