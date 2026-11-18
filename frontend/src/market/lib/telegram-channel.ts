import { getTelegramWebApp } from "@/market/lib/telegram-webapp";

/** Prefer Telegram WebApp link openers for t.me URLs; otherwise open in a new tab. */
export function openTelegramContactLink(url: string): void {
  const cleaned = url.trim();
  if (!cleaned) return;
  const tg = typeof window !== "undefined" ? getTelegramWebApp() : undefined;
  if (tg?.openTelegramLink && /(?:^|\.)t\.me\//i.test(cleaned)) {
    try {
      tg.openTelegramLink(cleaned);
      return;
    } catch {
      /* fallthrough */
    }
  }
  if (tg?.openLink) {
    try {
      tg.openLink(cleaned);
      return;
    } catch {
      /* fallthrough */
    }
  }
  window.open(cleaned, "_blank", "noopener,noreferrer");
}

export function normalizeExternalUrl(url: string | null | undefined): string | null {
  const raw = (url || "").trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^(t\.me|telegram\.(me|dog))\//i.test(raw)) return `https://${raw}`;
  if (raw.startsWith("@") && /^@[A-Za-z0-9_]{4,64}$/.test(raw)) {
    return `https://t.me/${raw.slice(1)}`;
  }
  try {
    const withProto = raw.includes("://") ? raw : `https://${raw}`;
    const parsed = new URL(withProto);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function normalizeTelegramChannelUrl(url: string | null | undefined): string | null {
  const normalized = normalizeExternalUrl(url);
  if (!normalized) return null;
  try {
    const withProto = normalized.includes("://") ? normalized : `https://${normalized}`;
    const parsed = new URL(withProto);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "t.me" || host === "telegram.me" || host === "telegram.dog") {
      return `https://t.me${parsed.pathname}${parsed.search}`;
    }
  } catch {
    /* ignore */
  }
  return normalized;
}
