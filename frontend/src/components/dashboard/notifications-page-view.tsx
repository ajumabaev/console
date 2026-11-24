"use client";

import { Settings } from "lucide-react";
import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";

import { NotificationsList } from "@/components/dashboard/notifications-list";
import { QueryError } from "@/components/dashboard/query-error";
import { showToast } from "@/components/toast/toast-provider";
import { LocalizedLink } from "@/components/ui/localized-link";
import { DashboardPageSkeleton } from "@/components/ui/skeleton";
import { getNotificationsPanelCopy } from "@/content/dashboard/notifications";
import { apiErrorMessage } from "@/lib/api-error-message";
import {
  fetchNotifications,
  markNotificationRead,
} from "@/lib/api-queries";
import { useIsPlatformAdmin } from "@/lib/dashboard-identity";
import { useCachedQuery } from "@/lib/hooks/use-cached-query";
import { peekQueryCache, QUERY_KEYS } from "@/lib/query-cache";
import type { MeShellResponse } from "@/types/api";
import { localizePath } from "@/lib/locale";
import { useDashboardPhone } from "@/lib/use-dashboard-mobile";
import { warmDashboardRoute } from "@/lib/warm-dashboard-data";
import type { NotificationListItem } from "@/types/api";
import type { Locale } from "@/types/landing";

type NotificationsPageViewProps = {
  locale: Locale;
};

/** Phone-only (< sm) full-page notifications. From sm up redirects back. */
export function NotificationsPageView({ locale }: NotificationsPageViewProps) {
  const router = useRouter();
  const phone = useDashboardPhone();
  const copy = useMemo(() => getNotificationsPanelCopy(locale), [locale]);
  const settingsHref = "/dashboard/settings?tab=notifications";
  const dashboardHref = localizePath("/dashboard", locale);

  const isPlatformAdmin = useIsPlatformAdmin();
  const me = peekQueryCache<MeShellResponse>(QUERY_KEYS.meShell);
  const notificationsEnabled =
    !isPlatformAdmin || me?.current_store?.id != null;

  const {
    data: notifications,
    loading,
    error,
    mutate: mutateNotifications,
    reload,
  } = useCachedQuery(
    notificationsEnabled ? QUERY_KEYS.notifications : null,
    () => fetchNotifications(),
    {
      staleMs: 30_000,
      enabled: notificationsEnabled,
    },
  );

  useEffect(() => {
    if (phone !== false) return;
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.replace(dashboardHref);
  }, [phone, router, dashboardHref]);

  const items = notifications?.items ?? [];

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
    void markNotificationRead(id).catch((err: unknown) => {
      showToast(apiErrorMessage(err, copy.title), "error");
    });
  };

  if (phone == null) {
    return <DashboardPageSkeleton label="Loading notifications" />;
  }

  if (phone === false) {
    return <DashboardPageSkeleton label="Loading notifications" />;
  }

  if (!notificationsEnabled) {
    router.replace(dashboardHref);
    return <DashboardPageSkeleton label="Loading notifications" />;
  }

  if (!notifications) {
    if (error) {
      return <QueryError error={error} onRetry={() => void reload()} />;
    }
    return <DashboardPageSkeleton label="Loading notifications" />;
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex items-center justify-end">
        <LocalizedLink
          href={settingsHref}
          prefetch
          onPointerEnter={() => warmDashboardRoute("/dashboard/settings")}
          onFocus={() => warmDashboardRoute("/dashboard/settings")}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-surface px-3.5 text-sm font-medium text-muted transition-colors hover:text-ink"
        >
          <Settings className="h-4 w-4" strokeWidth={1.75} />
          {copy.settings}
        </LocalizedLink>
      </div>
      <NotificationsList
        copy={copy}
        items={items}
        locale={locale}
        onMarkRead={onMarkRead}
        variant="page"
      />
    </div>
  );
}
