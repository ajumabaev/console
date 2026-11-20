"use client";

import { Bell } from "lucide-react";

import { DASHBOARD_NAV_ICONS } from "@/components/dashboard/dashboard-nav";
import { PanelEmptyState } from "@/components/dashboard/panel-empty-state";
import {
  resolveNotificationDetail,
  resolveNotificationTitle,
  type NotificationsPanelCopy,
} from "@/content/dashboard/notifications";
import {
  formatActivityGroupLabel,
  formatActivityItemTimestamp,
  groupActivitiesByDate,
} from "@/lib/activity-date-groups";
import { cn } from "@/lib/cn";
import type { NotificationKind, NotificationListItem } from "@/types/api";
import type { Locale } from "@/types/landing";

const kindIcon: Record<
  NotificationKind,
  (typeof DASHBOARD_NAV_ICONS)[keyof typeof DASHBOARD_NAV_ICONS]
> = {
  order: DASHBOARD_NAV_ICONS.orders,
  stock: DASHBOARD_NAV_ICONS.products,
  customer: DASHBOARD_NAV_ICONS.customers,
  broadcast: DASHBOARD_NAV_ICONS.bot,
};

const kindTone: Record<NotificationKind, string> = {
  order: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  stock: "bg-[color-mix(in_srgb,#f59e0b_16%,transparent)] text-[#f59e0b]",
  customer: "bg-[color-mix(in_srgb,#0ea5e9_16%,transparent)] text-[#0ea5e9]",
  broadcast:
    "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
};

function NotificationRow({
  item,
  locale,
  groupKind,
  titleTemplates,
  detailTemplates,
  onMarkRead,
}: {
  item: NotificationListItem;
  locale: Locale;
  groupKind: Parameters<typeof formatActivityItemTimestamp>[1];
  titleTemplates: NotificationsPanelCopy["titleTemplates"];
  detailTemplates: NotificationsPanelCopy["detailTemplates"];
  onMarkRead: (id: number) => void;
}) {
  const Icon = kindIcon[item.kind] ?? DASHBOARD_NAV_ICONS.orders;
  const unread = item.read_at == null;
  const tone = kindTone[item.kind] ?? kindTone.order;
  const title = resolveNotificationTitle(item, titleTemplates);
  const detail = resolveNotificationDetail(item, detailTemplates);
  const timestamp = formatActivityItemTimestamp(
    item.created_at,
    groupKind,
    locale,
  );

  return (
    <button
      type="button"
      className={cn(
        "flex w-full items-start gap-3 px-3 py-5 text-left transition-colors sm:px-4",
        unread ? "bg-inset/50" : "hover:bg-inset/40",
      )}
      onClick={() => {
        if (unread) onMarkRead(item.id);
      }}
    >
      <span
        className={cn(
          "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
          tone,
        )}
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
            {title}
          </p>
          {unread ? (
            <span
              className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-danger"
              aria-hidden
            />
          ) : null}
        </div>
        {detail ? (
          <p className="mt-0.5 truncate text-xs text-muted">{detail}</p>
        ) : null}
      </div>

      {timestamp ? (
        <time
          className="shrink-0 pt-0.5 text-xs tabular-nums text-muted"
          dateTime={item.created_at}
        >
          {timestamp}
        </time>
      ) : null}
    </button>
  );
}

export function NotificationsList({
  copy,
  items,
  locale,
  onMarkRead,
  className,
  /** Phone page: solid surface boxes per date (label stays outside). */
  variant = "panel",
}: {
  copy: NotificationsPanelCopy;
  items: NotificationListItem[];
  locale: Locale;
  onMarkRead: (id: number) => void;
  className?: string;
  variant?: "panel" | "page";
}) {
  const groups = groupActivitiesByDate(items);

  if (items.length === 0) {
    return <PanelEmptyState icon={Bell} title={copy.empty} />;
  }

  return (
    <div className={cn("space-y-5", className)}>
      {groups.map((group) => (
        <div key={group.id}>
          <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            {formatActivityGroupLabel(group, locale, {
              today: copy.groups.today,
              yesterday: copy.groups.yesterday,
            })}
          </h3>
          <ul
            className={cn(
              "divide-y divide-border overflow-hidden rounded-2xl",
              variant === "page" ? "bg-surface" : "bg-inset/30",
            )}
          >
            {group.items.map((item) => (
              <li key={item.id}>
                <NotificationRow
                  item={item}
                  locale={locale}
                  groupKind={group.kind}
                  titleTemplates={copy.titleTemplates}
                  detailTemplates={copy.detailTemplates}
                  onMarkRead={onMarkRead}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
