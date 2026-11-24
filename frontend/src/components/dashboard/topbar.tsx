"use client";

import { Bell, PanelLeft } from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { AccountMenu } from "@/components/dashboard/account-menu";
import { NotificationsPanel } from "@/components/dashboard/notifications-panel";
import { ProfileAvatar } from "@/components/dashboard/profile-avatar";
import { StoreSwitcher } from "@/components/dashboard/store-switcher";
import { showToast } from "@/components/toast/toast-provider";
import { getAccountMenuCopy } from "@/content/dashboard/account-menu";
import type { DashboardCopy } from "@/content/dashboard/messages";
import { getNotificationsPanelCopy } from "@/content/dashboard/notifications";
import {
  fetchNotifications,
  markNotificationRead,
} from "@/lib/api-queries";
import { apiErrorMessage } from "@/lib/api-error-message";
import { cn } from "@/lib/cn";
import { useDashboardHeaderActions } from "@/lib/dashboard-page-title";
import { useDashboardLayer } from "@/lib/dashboard-layer";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { localizePath } from "@/lib/locale";
import { useCloseOverlayOnPageScroll } from "@/lib/overlay-scroll";
import { QUERY_KEYS } from "@/lib/query-cache";
import {
  useDashboardMobile,
  useDashboardPhone,
} from "@/lib/use-dashboard-mobile";
import { useProfileAvatar } from "@/lib/use-profile-avatar";
import { warmDashboardRoute } from "@/lib/warm-dashboard-data";
import type { MeStoreSummary, NotificationListItem } from "@/types/api";
import type { Locale } from "@/types/landing";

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
  const router = useRouter();
  const mobile = useDashboardMobile();
  const phone = useDashboardPhone();
  const [overlay, setOverlay] = useState<OverlayKey>(null);
  const notificationsCopy = useMemo(() => getNotificationsPanelCopy(locale), [locale]);
  const accountCopy = useMemo(() => getAccountMenuCopy(locale), [locale]);
  const accountDisplayName =
    userDisplayName?.trim() || accountCopy.fallbackName;
  const notificationsHref = localizePath("/dashboard/notifications", locale);

  const notificationsEnabled = !isPlatformAdmin || currentStoreId != null;
  const {
    data: notifications,
    mutate: mutateNotifications,
  } = useCachedQuery(
    notificationsEnabled ? QUERY_KEYS.notifications : null,
    () => fetchNotifications(),
    {
      staleMs: 30_000,
      bypassStoreGate: true,
      enabled: notificationsEnabled,
    },
  );

  const isMobile = mobile === true;
  const isPhone = phone === true;
  /** From sm up — desktop-style notifications popover (not a separate page). */
  const notificationsAsPanel = phone !== true;
  const notificationsOpen =
    notificationsAsPanel && overlay === "notifications";
  const accountOpen = overlay === "account";
  const topbarOwnsLayer =
    (overlay === "notifications" && notificationsAsPanel) ||
    (overlay === "account" && !isMobile);

  useCloseOverlayOnPageScroll(topbarOwnsLayer, () => setOverlay(null));
  useDashboardLayer(topbarOwnsLayer, () => setOverlay(null), {
    id: "dashboard-topbar",
  });

  const items = notifications?.items ?? [];
  const unreadCount = notifications?.unread_count ?? 0;
  const hasUnread = unreadCount > 0;
  const avatarUrl = useProfileAvatar();
  const headerActions = useDashboardHeaderActions();
  const showStoreSwitcher = !isPlatformAdmin && stores.length > 1;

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
      showToast(apiErrorMessage(error, copy.errors.generic), "error");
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
              switchFailed={copy.errors.generic}
              className="max-w-[9.5rem] sm:max-w-[14rem]"
            />
          ) : null}
          {headerActions ? (
            <div className="hidden items-center justify-end gap-1.5 sm:gap-2 lg:flex">
              {headerActions}
            </div>
          ) : null}
          {notificationsEnabled ? (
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
            aria-haspopup={notificationsAsPanel ? "dialog" : undefined}
            onClick={() => {
              if (isPhone) {
                setOverlay(null);
                router.push(notificationsHref);
                warmDashboardRoute("/dashboard/notifications");
                return;
              }
              setOverlay((prev) =>
                prev === "notifications" ? null : "notifications",
              );
            }}
            onPointerEnter={() => {
              if (isPhone) warmDashboardRoute("/dashboard/notifications");
            }}
          >
            <Bell className="h-4 w-4" strokeWidth={1.75} />
            {hasUnread ? (
              <span
                className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-danger"
                aria-hidden
              />
            ) : null}
          </button>
          ) : null}

          {notificationsEnabled && notificationsAsPanel ? (
            <NotificationsPanel
              copy={notificationsCopy}
              items={items}
              locale={locale}
              open={notificationsOpen}
              onClose={() => setOverlay(null)}
              onMarkRead={onMarkRead}
            />
          ) : null}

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
            onClick={() =>
              setOverlay((prev) => (prev === "account" ? null : "account"))
            }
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
