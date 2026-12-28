"use client";

import {
  Clock3,
  CreditCard,
  Eye,
  FileText,
  FolderOpen,
  LogIn,
  Receipt,
  ShoppingBag,
} from "lucide-react";

import type {
  CustomerActivityKindKey,
  CustomerEditCopy,
} from "@/content/dashboard/customer-edit";
import { getOpsCopy } from "@/content/ops";
import {
  formatActivityGroupLabel,
  formatActivityItemTimestamp,
  groupActivitiesByDate,
} from "@/lib/activity-date-groups";
import { cn } from "@/lib/cn";
import { localizePlace } from "@/lib/localize-place";
import type { CustomerActivityItem } from "@/types/api";
import type { Locale } from "@/types/landing";

const PAGE_LABELS: Record<Locale, Record<string, string>> = {
  ru: {
    home: "Главная",
    shop: "Магазин",
    buy: "Покупка",
    convert: "Обмен",
    profile: "Профиль",
    "profile/settings": "Настройки",
    "profile/language": "Язык",
    "profile/privacy": "Приватность",
    "profile/currency": "Валюта",
    "profile/promocode": "Промокод",
    rating: "Рейтинг",
    referral: "Рефералы",
    tasks: "Задания",
    "tasks/buys": "Покупки",
    "tasks/special": "Особые задания",
    "tasks/referrals": "Рефералы",
    "tasks/giveaways": "Розыгрыши",
    rewards: "Награды",
    "rewards/withdraw": "Вывод",
    "rewards/withdraw/confirm": "Подтверждение вывода",
    "rewards/withdraw/success": "Вывод выполнен",
    "rewards/spend-gifts": "Подарки за награды",
    inventory: "Инвентарь",
    "inventory/gifts": "Подарки",
    "inventory/premium": "Premium",
    "inventory/history": "История",
    "inventory/owned": "Мои",
    orders: "Заказы",
    "orders/all": "Все заказы",
    "orders/completed": "Завершённые заказы",
    "orders/cancelled": "Отменённые заказы",
    balance: "Баланс",
    "balance/topup": "Пополнение",
    "balance/incoming": "Входящие",
    "balance/outgoing": "Исходящие",
    "balance/history": "История баланса",
    subscriptions: "Подписки",
    offer: "Оферта",
    "legal/terms": "Условия",
    "legal/privacy": "Конфиденциальность",
    "legal/cookies": "Cookie",
    "legal/refunds": "Возвраты",
  },
  en: {
    home: "Home",
    shop: "Shop",
    buy: "Buy",
    convert: "Convert",
    profile: "Profile",
    "profile/settings": "Settings",
    "profile/language": "Language",
    "profile/privacy": "Privacy",
    "profile/currency": "Currency",
    "profile/promocode": "Promo code",
    rating: "Rating",
    referral: "Referrals",
    tasks: "Tasks",
    "tasks/buys": "Purchases",
    "tasks/special": "Special tasks",
    "tasks/referrals": "Referrals",
    "tasks/giveaways": "Giveaways",
    rewards: "Rewards",
    "rewards/withdraw": "Withdraw",
    "rewards/withdraw/confirm": "Withdraw confirmation",
    "rewards/withdraw/success": "Withdraw complete",
    "rewards/spend-gifts": "Reward gifts",
    inventory: "Inventory",
    "inventory/gifts": "Gifts",
    "inventory/premium": "Premium",
    "inventory/history": "History",
    "inventory/owned": "Owned",
    orders: "Orders",
    "orders/all": "All orders",
    "orders/completed": "Completed orders",
    "orders/cancelled": "Cancelled orders",
    balance: "Balance",
    "balance/topup": "Top up",
    "balance/incoming": "Incoming",
    "balance/outgoing": "Outgoing",
    "balance/history": "Balance history",
    subscriptions: "Subscriptions",
    offer: "Offer",
    "legal/terms": "Terms",
    "legal/privacy": "Privacy",
    "legal/cookies": "Cookies",
    "legal/refunds": "Refunds",
  },
  uz: {
    home: "Bosh sahifa",
    shop: "Do‘kon",
    buy: "Xarid",
    convert: "Almashtirish",
    profile: "Profil",
    "profile/settings": "Sozlamalar",
    "profile/language": "Til",
    "profile/privacy": "Maxfiylik",
    "profile/currency": "Valyuta",
    "profile/promocode": "Promokod",
    rating: "Reyting",
    referral: "Referallar",
    tasks: "Vazifalar",
    "tasks/buys": "Xaridlar",
    "tasks/special": "Maxsus vazifalar",
    "tasks/referrals": "Referallar",
    "tasks/giveaways": "O‘yinlar",
    rewards: "Mukofotlar",
    "rewards/withdraw": "Yechib olish",
    "rewards/withdraw/confirm": "Yechib olishni tasdiqlash",
    "rewards/withdraw/success": "Yechib olindi",
    "rewards/spend-gifts": "Mukofot sovg‘alari",
    inventory: "Inventar",
    "inventory/gifts": "Sovg‘alar",
    "inventory/premium": "Premium",
    "inventory/history": "Tarix",
    "inventory/owned": "Mening",
    orders: "Buyurtmalar",
    "orders/all": "Barcha buyurtmalar",
    "orders/completed": "Yakunlangan buyurtmalar",
    "orders/cancelled": "Bekor buyurtmalar",
    balance: "Balans",
    "balance/topup": "To‘ldirish",
    "balance/incoming": "Kirim",
    "balance/outgoing": "Chiqim",
    "balance/history": "Balans tarixi",
    subscriptions: "Obunalar",
    offer: "Oferta",
    "legal/terms": "Shartlar",
    "legal/privacy": "Maxfiylik",
    "legal/cookies": "Cookie",
    "legal/refunds": "Qaytarish",
  },
};

function localizeActivityHelp(
  kind: string,
  detail: string,
  locale: Locale,
): string {
  const raw = detail.trim();
  if (!raw) return "";
  if (kind === "order_created" || kind === "order_viewed" || kind === "checkout") {
    const number = raw.replace(/^№\s*/, "");
    return number ? `№${number}` : "";
  }
  const asset = getOpsCopy(locale).assetTypes[raw.toUpperCase()];
  if (asset && (kind === "category_viewed" || kind === "login")) return asset;
  const page = PAGE_LABELS[locale][raw] ?? PAGE_LABELS.ru[raw];
  if (page && (kind === "page_viewed" || kind === "login")) return page;
  if (kind === "category_viewed") return raw;
  if (kind === "page_viewed") return "";
  if (kind === "login" && /^\d+$/.test(raw)) return `№${raw}`;
  if (kind === "login") {
    return raw
      .split(" · ")
      .map((part, index) => (index === 0 ? part : localizePlace(part, locale)))
      .filter(Boolean)
      .join(" · ");
  }
  return raw;
}

const ActivityIcon = {
  order_created: ShoppingBag,
  order_viewed: Receipt,
  product_viewed: Eye,
  checkout: CreditCard,
  login: LogIn,
  category_viewed: FolderOpen,
  page_viewed: FileText,
} as const;

const activityIconTone: Record<CustomerActivityKindKey, string> = {
  order_created:
    "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  order_viewed:
    "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success",
  product_viewed:
    "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  checkout: "bg-[color-mix(in_srgb,#f59e0b_16%,transparent)] text-[#f59e0b]",
  login: "bg-inset text-muted",
  category_viewed:
    "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent",
  page_viewed: "bg-inset text-muted",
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
