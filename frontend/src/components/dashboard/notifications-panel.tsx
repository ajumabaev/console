"use client";

import { Settings } from "lucide-react";
import { useEffect, useRef } from "react";

import { NotificationsList } from "@/components/dashboard/notifications-list";
import { LocalizedLink } from "@/components/ui/localized-link";
import type { NotificationsPanelCopy } from "@/content/dashboard/notifications";
import { warmDashboardRoute } from "@/lib/warm-dashboard-data";
import type { NotificationListItem } from "@/types/api";
import type { Locale } from "@/types/landing";

type NotificationsPanelProps = {
  copy: NotificationsPanelCopy;
  items: NotificationListItem[];
  locale: Locale;
  open: boolean;
  onClose: () => void;
  onMarkRead: (id: number) => void;
};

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

      <div className="max-h-[min(70vh,28rem)] overflow-y-auto overscroll-contain px-4 py-3">
        <NotificationsList
          copy={copy}
          items={items}
          locale={locale}
          onMarkRead={onMarkRead}
        />
      </div>
    </div>
  );
}
