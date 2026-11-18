"use client";

import { Broadcast } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

import { useAuth } from "@/market/components/auth/auth-provider";
import { useSiteConfig } from "@/market/components/site-config-provider";
import { ActionSheet } from "@/market/components/drawers/action-sheet";
import { Button } from "@/market/components/ui/button";
import { useChannelSubscription } from "@/market/lib/hooks/use-channel-subscription";
import { dictionaries } from "@/market/lib/i18n";
import { stripLocale } from "@/market/lib/i18n/locale";
import {
  normalizeExternalUrl,
  normalizeTelegramChannelUrl,
  openTelegramContactLink,
} from "@/market/lib/telegram-channel";
import { useClientLocale } from "@/market/lib/use-client-locale";

/** Wait after home paint before showing the sheet — matches StarPay timing. */
const SHEET_OPEN_DELAY_MS = 880;

/**
 * News-channel sheet on home: when membership is checkable and the user is not
 * subscribed. Re-arms after leave (StarPay parity, no rewards / onboarding).
 */
export function ChannelSubscribeSheet() {
  const pathname = stripLocale(usePathname() || "/");
  const { user } = useAuth();
  const { locale } = useClientLocale();
  const { communityUrl } = useSiteConfig();
  const t = dictionaries[locale];
  const enabled = Boolean(user);
  const { data: membership, loading, error, reload } = useChannelSubscription(enabled);

  const configUrl = normalizeTelegramChannelUrl(communityUrl);
  const apiUrl = normalizeTelegramChannelUrl(membership?.channel_url);
  const channelUrl = apiUrl || (membership && !membership.subscribed ? configUrl : null);
  const hasChannel = Boolean(channelUrl);
  const channelTitle = (membership?.channel_title || "").trim() || t.channelTitle;
  const photoUrl = (membership?.channel_photo_url || "").trim();
  const isSubscribed = Boolean(membership?.subscribed);
  const checkable = Boolean(membership?.checkable);
  const fetched = enabled && !loading;
  const failed = Boolean(error);

  const [open, setOpen] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const armedRef = useRef(false);
  const wasSubscribedRef = useRef(false);
  const openTimerRef = useRef<number | null>(null);

  // Fresh membership when landing on home — leave channel must re-prompt.
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  useEffect(() => {
    if (pathname !== "/" || !enabled) return;
    void reloadRef.current().catch(() => {
      /* keep last known membership */
    });
  }, [pathname, enabled]);

  // If user was subscribed and then left, allow the sheet to arm again.
  useEffect(() => {
    if (isSubscribed) {
      wasSubscribedRef.current = true;
      armedRef.current = false;
      setOpen(false);
      return;
    }
    if (wasSubscribedRef.current && !isSubscribed) {
      armedRef.current = false;
      wasSubscribedRef.current = false;
    }
  }, [isSubscribed]);

  const canPrompt =
    pathname === "/" &&
    fetched &&
    !failed &&
    checkable &&
    hasChannel &&
    !isSubscribed &&
    Boolean(normalizeExternalUrl(channelUrl));

  useEffect(() => {
    if (pathname !== "/" && open) {
      setOpen(false);
    }
  }, [open, pathname]);

  useEffect(() => {
    setPhotoFailed(false);
  }, [photoUrl]);

  useEffect(() => {
    if (!user?.id) {
      armedRef.current = false;
      setOpen(false);
      if (openTimerRef.current != null) {
        window.clearTimeout(openTimerRef.current);
        openTimerRef.current = null;
      }
      return;
    }

    if (!canPrompt || armedRef.current) return;

    openTimerRef.current = window.setTimeout(() => {
      openTimerRef.current = null;
      if (!canPrompt || armedRef.current) return;
      if (pathname !== "/") return;
      armedRef.current = true;
      setOpen(true);
    }, SHEET_OPEN_DELAY_MS);

    return () => {
      if (openTimerRef.current != null) {
        window.clearTimeout(openTimerRef.current);
        openTimerRef.current = null;
      }
    };
  }, [canPrompt, pathname, user?.id]);

  const handleClose = useCallback(() => {
    setOpen(false);
  }, []);

  const handleSubscribe = useCallback(() => {
    if (!channelUrl) return;
    openTelegramContactLink(channelUrl);
    setOpen(false);
  }, [channelUrl]);

  if (!canPrompt && !open) return null;

  const showPhoto = Boolean(photoUrl) && !photoFailed;

  return (
    <ActionSheet open={open} onClose={handleClose} title={t.channelSheetTitle}>
      <div className="flex flex-col items-center gap-4 pb-2 pt-1">
        <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-surface">
          {showPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photoUrl}
              alt=""
              className="h-full w-full object-cover"
              onError={() => setPhotoFailed(true)}
            />
          ) : (
            <Broadcast className="h-9 w-9 text-gold" weight="regular" />
          )}
        </div>

        <p className="max-w-[20rem] text-center text-base font-semibold text-ink">{channelTitle}</p>

        <p className="max-w-[20rem] text-center text-[13px] leading-relaxed text-muted">
          {t.channelSubtitle}
        </p>

        <Button type="button" className="mt-1 w-full" onClick={handleSubscribe}>
          {t.channelSubscribe}
        </Button>
      </div>
    </ActionSheet>
  );
}
