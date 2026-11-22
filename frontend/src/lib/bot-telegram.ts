import type { BotTelegramStatus } from "@/types/api";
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

/** True only when Telegram reported a partial profile sync — not background Celery. */
export function shouldWarnTelegramProfilePartial(
  telegram: BotTelegramStatus | null | undefined,
): boolean {
  if (!telegram) return false;
  if (telegram.sync_status === "pending") return false;
  return telegram.last_error_code === "TELEGRAM_PROFILE_PARTIAL";
}

export function telegramIssueDetail(
  telegram: BotTelegramStatus | null | undefined,
): string | null {
  if (!telegram) return null;
  const detail = (telegram.last_error_detail || "").trim();
  if (detail) return detail;
  const code = (telegram.last_error_code || "").trim();
  if (code && code !== "TELEGRAM_PROFILE_PARTIAL") return code;
  if (telegram.last_error_code === "TELEGRAM_PROFILE_PARTIAL") {
    return (
      detail ||
      "Failed to sync bot name, description, or commands in Telegram"
    );
  }
  return null;
}