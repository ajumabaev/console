"use client";

import {
  Clock3,
  Eye,
  FolderOpen,
  LogIn,
  ShoppingBag,
  ShoppingCart,
} from "lucide-react";

import type {
  CustomerActivityKindKey,
  CustomerEditCopy,
} from "@/content/dashboard/customer-edit";
import {
  formatActivityGroupLabel,
  formatActivityItemTimestamp,
  groupActivitiesByDate,
} from "@/lib/activity-date-groups";
import { cn } from "@/lib/cn";
import { localizePlace } from "@/lib/localize-place";
import type { CustomerActivityItem } from "@/types/api";
import type { Locale } from "@/types/landing";

function localizeActivityHelp(
  kind: string,
  detail: string,
  locale: Locale,
): string {
  const raw = detail.trim();
  if (!raw) return "";
  if (kind !== "login") return raw;
  return raw
    .split(" · ")
    .map((part, index) => (index === 0 ? part : localizePlace(part, locale)))
    .filter(Boolean)
    .join(" · ");
}

const ActivityIcon = {
  order_created: ShoppingBag,
  product_viewed: Eye,
  cart_added: ShoppingCart,
  login: LogIn,
  category_viewed: FolderOpen,
} as const;

const activityIconTone: Record<CustomerActivityKindKey, string> = {
  order_created:
    "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  product_viewed:
    "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  cart_added: "bg-[color-mix(in_srgb,#f59e0b_16%,transparent)] text-[#f59e0b]",
  login: "bg-inset text-muted",
  category_viewed:
    "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
};

type CustomerActivityFeedProps = {
  copy: CustomerEditCopy;
  items: CustomerActivityItem[];
  locale: Locale;
  className?: string;
};

export function CustomerActivityFeed({
  copy,
  items,
  locale,
  className,
}: CustomerActivityFeedProps) {
  const groups = groupActivitiesByDate(items);

  return (
    <div className={cn("space-y-6", className)}>
      {groups.map((group) => (
        <div key={group.id}>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">
            {formatActivityGroupLabel(group, locale, {
              today: copy.activity.groups.today,
              yesterday: copy.activity.groups.yesterday,
            })}
          </h3>
          <ul className="divide-y divide-border rounded-2xl bg-inset/30">
            {group.items.map((item) => {
              const kind = item.kind as CustomerActivityKindKey;
              const Icon = ActivityIcon[kind] ?? Clock3;
              const title = copy.activity.titles[kind] ?? item.kind;
              const help = localizeActivityHelp(kind, item.detail, locale);
              const timestamp = formatActivityItemTimestamp(
                item.created_at,
                group.kind,
                locale,
              );
              const tone =
                activityIconTone[kind] ?? "bg-inset text-muted";

              return (
                <li
                  key={item.id}
                  className="flex items-start gap-3 px-3 py-3.5 first:pt-3 last:pb-3 sm:px-4"
                >
                  <span
                    className={cn(
                      "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
                      tone,
                    )}
                  >
                    <Icon
                      className="h-4 w-4"
                      strokeWidth={1.75}
                      aria-hidden
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink">{title}</p>
                    {help ? (
                      <p className="mt-0.5 text-xs text-muted">{help}</p>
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
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
