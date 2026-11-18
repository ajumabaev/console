"use client";

import { Bell, Settings } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";

import { DASHBOARD_NAV_ICONS } from "@/components/dashboard/dashboard-nav";
import { PanelEmptyState } from "@/components/dashboard/panel-empty-state";
import { LocalizedLink } from "@/components/ui/localized-link";
import type { NotificationsPanelCopy } from "@/content/dashboard/notifications";
import { cn } from "@/lib/cn";
import { formatLocaleDateTime } from "@/lib/format";
import { warmDashboardRoute } from "@/lib/warm-dashboard-data";
import type { NotificationKind, NotificationListItem } from "@/types/api";
import type { Locale } from "@/types/landing";

type NotificationsPanelProps = {
  copy: NotificationsPanelCopy;
  items: NotificationListItem[];
  locale: Locale;
  open: boolean;
  onClose: () => void;
  onMarkRead: (id: number) => void;
};

const kindIcon: Record<NotificationKind, (typeof DASHBOARD_NAV_ICONS)[keyof typeof DASHBOARD_NAV_ICONS]> = {
  order: DASHBOARD_NAV_ICONS.orders,
  stock: DASHBOARD_NAV_ICONS.products,
  customer: DASHBOARD_NAV_ICONS.customers,
  broadcast: DASHBOARD_NAV_ICONS.bot,
};

const kindTone: Record<NotificationKind, string> = {
  order: "#3b82f6",
  stock: "#f59e0b",
  customer: "#0ea5e9",
  broadcast: "#22c55e",
};

function NotificationRow({
  item,
  locale,
  onMarkRead,
}: {
  item: NotificationListItem;
  locale: Locale;
  onMarkRead: (id: number) => void;
}) {
  const Icon = kindIcon[item.kind] ?? DASHBOARD_NAV_ICONS.orders;
  const unread = item.read_at == null;
  const tone = kindTone[item.kind] ?? kindTone.order;
  const time = formatLocaleDateTime(item.created_at, locale, {
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });

  return (
    <button
      type="button"
      className={cn(
        "flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-left transition-colors",
        unread ? "bg-inset" : "hover:bg-inset/70",
      )}
      onClick={() => {
        if (unread) onMarkRead(item.id);
      }}
    >
      <span
        className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
        style={{ backgroundColor: tone }}
        aria-hidden
      >
        <Icon className="h-4 w-4" strokeWidth={1.75} />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <p
            className={cn(
              "min-w-0 flex-1 text-sm leading-snug text-ink",
              unread && "font-medium",
            )}
          >
            {item.title}
          </p>
          {unread ? (
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-danger" aria-hidden />
          ) : null}
        </div>
        {time ? <p className="mt-1.5 text-xs text-muted">{time}</p> : null}
      </div>
    </button>
  );
}

export function NotificationsPanel({
  copy,
  items,
  locale,
  open,
  onClose,
  onMarkRead,
}: NotificationsPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const settingsHref = "/dashboard/settings?tab=notifications";

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target)) return;
      const trigger = document.getElementById("dashboard-notifications-trigger");
      if (trigger?.contains(target)) return;
      onClose();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  const important = useMemo(
    () => items.filter((item) => item.important),
    [items],
  );
  const other = useMemo(
    () => items.filter((item) => !item.important),
    [items],
  );

  if (!open) return null;

  return (
    <div
      id="dashboard-notifications-panel"
      ref={panelRef}
      role="dialog"
      aria-label={copy.title}
      data-dashboard-overlay=""
      className="absolute right-0 top-[calc(100%+0.5rem)] z-50 flex w-[min(100vw-1.5rem,22rem)] flex-col overflow-hidden rounded-2xl bg-surface shadow-[0_12px_40px_rgb(0_0_0/0.14)] dark:shadow-[0_12px_40px_rgb(0_0_0/0.45)]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold text-ink">{copy.title}</h2>
        <LocalizedLink
          href={settingsHref}
          prefetch
          onPointerEnter={() => warmDashboardRoute("/dashboard/settings")}
          onFocus={() => warmDashboardRoute("/dashboard/settings")}
          onClick={onClose}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink"
          aria-label={copy.settings}
        >
          <Settings className="h-4 w-4" strokeWidth={1.75} />
        </LocalizedLink>
      </div>

      <div className="max-h-[min(70vh,28rem)] space-y-4 overflow-y-auto overscroll-contain p-2">
        {items.length === 0 ? (
          <PanelEmptyState icon={Bell} title={copy.empty} />
        ) : (
          <>
            {important.length > 0 ? (
              <section className="space-y-1">
                <p className="px-3 pb-1 text-xs font-medium text-muted">{copy.important}</p>
                <ul className="space-y-1">
                  {important.map((item) => (
                    <li key={item.id}>
                      <NotificationRow
                        item={item}
                        locale={locale}
                        onMarkRead={onMarkRead}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {other.length > 0 ? (
              <section className="space-y-1">
                <p className="px-3 pb-1 text-xs font-medium text-muted">{copy.other}</p>
                <ul className="space-y-1">
                  {other.map((item) => (
                    <li key={item.id}>
                      <NotificationRow
                        item={item}
                        locale={locale}
                        onMarkRead={onMarkRead}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
