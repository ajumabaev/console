"use client";

import { useEffect } from "react";

import {
  BOT_TELEGRAM_POLL_MAX_MS,
  BOT_TELEGRAM_POLL_MS,
  botNeedsTelegramPoll,
} from "@/lib/bot-telegram";
import type { BotResponse } from "@/types/api";

export function useBotTelegramPoll(
  bot: BotResponse | null | undefined,
  reload: () => void | Promise<unknown>,
) {
  const needsPoll = botNeedsTelegramPoll(bot);

  useEffect(() => {
    if (!needsPoll) return;

    let cancelled = false;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      if (cancelled) return;
      if (Date.now() - startedAt >= BOT_TELEGRAM_POLL_MAX_MS) {
        window.clearInterval(timer);
        return;
      }
      void reload();
    }, BOT_TELEGRAM_POLL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [needsPoll, reload]);
}