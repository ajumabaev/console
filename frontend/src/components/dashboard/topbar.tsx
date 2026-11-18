"use client";

import { Bell, PanelLeft } from "lucide-react";
import { useMemo, useState } from "react";

import { AccountMenu } from "@/components/dashboard/account-menu";
import { NotificationsPanel } from "@/components/dashboard/notifications-panel";
import { ProfileAvatar } from "@/components/dashboard/profile-avatar";
import { StoreSwitcher } from "@/components/dashboard/store-switcher";
import { getAccountMenuCopy } from "@/content/dashboard/account-menu";
import type { DashboardCopy } from "@/content/dashboard/messages";
import { getNotificationsPanelCopy } from "@/content/dashboard/notifications";
import { ApiError } from "@/lib/api-client";
import {
  fetchNotifications,
  markNotificationRead,
} from "@/lib/api-queries";
import { cn } from "@/lib/cn";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { useCloseOverlayOnPageScroll } from "@/lib/overlay-scroll";
import { QUERY_KEYS } from "@/lib/query-cache";
import { useProfileAvatar } from "@/lib/use-profile-avatar";
import type { MeStoreSummary, NotificationListItem } from "@/types/api";
import type { Locale } from "@/types/landing";
import { showToast } from "@/components/toast/toast-provider";

type DashboardTopbarProps = {
  copy: DashboardCopy;
  locale: Locale;
  pageTitle: string;
  sidebarOpen: boolean;
  onSidebarToggle: () => void;
  stores?: readonly MeStoreSummary[];
  currentStoreId?: number | null;
  isPlatformAdmin?: boolean;
  userDisplayName?: string | null;
};

type OverlayKey = "notifications" | "account" | null;

export function DashboardTopbar({
  copy,
  locale,
  pageTitle,
  sidebarOpen,
  onSidebarToggle,
  stores = [],
  currentStoreId = null,
  isPlatformAdmin = false,
  userDisplayName = null,
}: DashboardTopbarProps) {
  const [overlay, setOverlay] = useState<OverlayKey>(null);
  const notificationsCopy = useMemo(() => getNotificationsPanelCopy(locale), [locale]);
  const accountCopy = useMemo(() => getAccountMenuCopy(locale), [locale]);
  const accountDisplayName =
    userDisplayName?.trim() || accountCopy.fallbackName;

  const {
    data: notifications,
    mutate: mutateNotifications,
  } = useCachedQuery(QUERY_KEYS.notifications, () => fetchNotifications(), {
    staleMs: 30_000,
  });

  useCloseOverlayOnPageScroll(Boolean(overlay), () => setOverlay(null));

  const items = notifications?.items ?? [];
  const unreadCount = notifications?.unread_count ?? 0;
  const hasUnread = unreadCount > 0;
  const notificationsOpen = overlay === "notifications";
  const accountOpen = overlay === "account";
  const avatarUrl = useProfileAvatar();
  const showStoreSwitcher = stores.length > 1 || isPlatformAdmin;

  const onMarkRead = (id: number) => {
    mutateNotifications((prev) => {
      if (!prev) {
        return {
          items: [],
          total: 0,
          page: 1,
          page_size: 20,
          unread_count: 0,
        };
      }
      const nextItems: NotificationListItem[] = prev.items.map((item) =>
        item.id === id && item.read_at == null
          ? { ...item, read_at: new Date().toISOString() }
          : item,
      );
      const wasUnread = prev.items.some(
        (item) => item.id === id && item.read_at == null,
      );
      return {
        ...prev,
        items: nextItems,
        unread_count: wasUnread
          ? Math.max(0, prev.unread_count - 1)
          : prev.unread_count,
      };
    });
    void markNotificationRead(id).catch((error: unknown) => {
      const detail =
        error instanceof ApiError ? error.detail : "Failed to mark as read";
      showToast(detail, "error");
    });
  };

  return (
    <header className="z-30 shrink-0 bg-canvas">
      <div className="relative mx-auto flex min-h-14 w-full max-w-[1152px] items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:text-ink"
            onClick={onSidebarToggle}
            aria-label={sidebarOpen ? copy.header.closeSidebar : copy.header.openSidebar}
            aria-expanded={sidebarOpen}
            aria-controls="dashboard-sidebar"
          >
            <PanelLeft className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <h1 className="truncate font-display text-lg font-semibold tracking-tight text-ink sm:text-xl">
            {pageTitle}
          </h1>
        </div>

        <div className="relative flex shrink-0 items-center gap-1.5 sm:gap-2">
          {showStoreSwitcher ? (
            <StoreSwitcher
              stores={stores}
              currentStoreId={currentStoreId}
              label={copy.header.storeSwitcher}
              className="max-w-[9.5rem] sm:max-w-[14rem]"
            />
          ) : null}
          <button
            id="dashboard-notifications-trigger"
            type="button"
            className={cn(
              "relative inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors",
              hasUnread
                ? "bg-surface text-ink"
                : "text-muted hover:text-ink",
            )}
            aria-label={copy.header.notifications}
            aria-expanded={notificationsOpen}
            aria-haspopup="dialog"
            onClick={() =>
              setOverlay((prev) => (prev === "notifications" ? null : "notifications"))
            }
          >
            <Bell className="h-4 w-4" strokeWidth={1.75} />
            {hasUnread ? (
              <span
                className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-danger"
                aria-hidden
              />
            ) : null}
          </button>

          <NotificationsPanel
            copy={notificationsCopy}
            items={items}
            locale={locale}
            open={notificationsOpen}
            onClose={() => setOverlay(null)}
            onMarkRead={onMarkRead}
          />

          <button
            id="dashboard-account-trigger"
            type="button"
            className={cn(
              "inline-flex h-10 w-10 items-center justify-center rounded-full transition-opacity hover:opacity-90",
              accountOpen && "opacity-90",
            )}
            aria-label={copy.header.account}
            aria-expanded={accountOpen}
            aria-haspopup="dialog"
            onClick={() => setOverlay((prev) => (prev === "account" ? null : "account"))}
          >
            <ProfileAvatar
              src={avatarUrl}
              className="h-8 w-8 bg-surface"
              iconClassName="h-4 w-4"
            />
          </button>

          <AccountMenu
            copy={accountCopy}
            locale={locale}
            open={accountOpen}
            displayName={accountDisplayName}
            onClose={() => setOverlay(null)}
          />
        </div>
      </div>
    </header>
  );
}
