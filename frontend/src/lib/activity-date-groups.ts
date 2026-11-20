import { localeTag } from "@/lib/format";

export type ActivityDateGroupKind =
  | "today"
  | "yesterday"
  | "day"
  | "month"
  | "month_year";

export type ActivityDateGroupMeta = {
  id: string;
  kind: ActivityDateGroupKind;
  year: number;
  month: number;
  day?: number;
};

export type ActivityDateGroup<T extends { created_at: string } = { created_at: string }> =
  ActivityDateGroupMeta & {
    items: T[];
  };

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function activityDateGroupKey(
  iso: string,
  now = new Date(),
): ActivityDateGroupMeta {
  const event = new Date(iso);
  if (Number.isNaN(event.getTime())) {
    return {
      id: "invalid",
      kind: "day",
      year: now.getFullYear(),
      month: now.getMonth(),
      day: now.getDate(),
    };
  }

  const year = event.getFullYear();
  const month = event.getMonth();
  const day = event.getDate();

  const todayStart = startOfLocalDay(now);
  const eventStart = startOfLocalDay(event);
  const diffMs = todayStart.getTime() - eventStart.getTime();
  const diffDays = Math.round(diffMs / 86_400_000);

  if (diffDays === 0) {
    return { id: "today", kind: "today", year, month, day };
  }
  if (diffDays === 1) {
    return { id: `yesterday-${year}-${month}-${day}`, kind: "yesterday", year, month, day };
  }

  const nowYear = now.getFullYear();
  const nowMonth = now.getMonth();

  if (year === nowYear) {
    if (month === nowMonth) {
      return { id: `day-${year}-${month}-${day}`, kind: "day", year, month, day };
    }
    return { id: `month-${year}-${month}`, kind: "month", year, month };
  }

  return { id: `month-${year}-${month}`, kind: "month_year", year, month };
}

export function groupActivitiesByDate<T extends { created_at: string }>(
  items: T[],
  now = new Date(),
): Array<ActivityDateGroup<T>> {
  const map = new Map<string, ActivityDateGroup<T>>();

  for (const item of items) {
    const meta = activityDateGroupKey(item.created_at, now);
    const existing = map.get(meta.id);
    if (existing) {
      existing.items.push(item);
    } else {
      map.set(meta.id, {
        id: meta.id,
        kind: meta.kind,
        year: meta.year,
        month: meta.month,
        day: meta.day,
        items: [item],
      });
    }
  }

  const groups = [...map.values()];
  groups.sort((a, b) => {
    const aTs = Date.parse(a.items[0]?.created_at ?? "");
    const bTs = Date.parse(b.items[0]?.created_at ?? "");
    return bTs - aTs;
  });

  for (const group of groups) {
    group.items.sort(
      (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
    );
  }

  return groups;
}

export function formatActivityGroupLabel(
  group: Pick<ActivityDateGroupMeta, "kind" | "year" | "month" | "day">,
  locale: string,
  labels: { today: string; yesterday: string },
): string {
  if (group.kind === "today") return labels.today;
  if (group.kind === "yesterday") return labels.yesterday;

  const date =
    group.kind === "day" && group.day != null
      ? new Date(group.year, group.month, group.day)
      : new Date(group.year, group.month, 1);

  if (group.kind === "day") {
    return date.toLocaleDateString(localeTag(locale), {
      day: "numeric",
      month: "long",
    });
  }

  if (group.kind === "month") {
    return date.toLocaleDateString(localeTag(locale), { month: "long" });
  }

  return date.toLocaleDateString(localeTag(locale), {
    month: "long",
    year: "numeric",
  });
}

export function isDayLevelActivityGroup(
  kind: ActivityDateGroupKind,
): boolean {
  return kind === "today" || kind === "yesterday" || kind === "day";
}

export function formatActivityItemTimestamp(
  iso: string,
  groupKind: ActivityDateGroupKind,
  locale: string,
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  if (isDayLevelActivityGroup(groupKind)) {
    return date.toLocaleTimeString(localeTag(locale), {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  }

  const day = date.toLocaleDateString(localeTag(locale), {
    day: "numeric",
    month: "short",
  });
  const time = date.toLocaleTimeString(localeTag(locale), {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${day}, ${time}`;
}