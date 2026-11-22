import type { BotResponse } from "@/types/api";

/** Ignore duplicate start/stop taps — no extra UI affordance. */
export const BOT_TOGGLE_COOLDOWN_MS = 12_000;
export const BOT_TOGGLE_RATE_LIMIT_COOLDOWN_MS = 45_000;

export const BOT_TELEGRAM_POLL_MS = 2_500;
export const BOT_TELEGRAM_POLL_MAX_MS = 45_000;

export function botNeedsTelegramPoll(
  bot: Pick<BotResponse, "is_running" | "telegram"> | null | undefined,
): boolean {
  if (!bot?.is_running) return false;
  const tg = bot.telegram;
  if (tg == null) return true;
  if (tg.sync_status === "pending") return true;
  if (tg.webhook_ok && !tg.profile_ok && tg.sync_status !== "error") return true;
  return false;
}