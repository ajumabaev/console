"use client";

import { useSearchParams } from "next/navigation";

import { AnalyticsView } from "@/components/dashboard/analytics-view";
import { BotView } from "@/components/dashboard/bot-view";
import { SettingsView } from "@/components/dashboard/settings-view";
import { ProductEditView } from "@/components/dashboard/product-edit-view";
import { ProductCreateView } from "@/components/dashboard/product-create-view";
import { CategoryEditView } from "@/components/dashboard/category-edit-view";
import { CategoryCreateView } from "@/components/dashboard/category-create-view";
import { OrderDetailView } from "@/components/dashboard/order-detail-view";
import { CustomerEditView } from "@/components/dashboard/customer-edit-view";
import { PlatformBotDetailView } from "@/components/dashboard/platform-bot-detail-view";
import {
  useDashboardIdParam,
  useDashboardLocale,
} from "@/components/dashboard/dashboard-route-page";
import { getCategoryCreateCopy } from "@/content/dashboard/category-create";
import { getCategoryEditCopy } from "@/content/dashboard/category-edit";
import { getCustomerEditCopy } from "@/content/dashboard/customer-edit";
import { getOrderDetailCopy } from "@/content/dashboard/order-detail";
import { getAnalyticsPageCopy } from "@/content/dashboard/analytics";
import { getBotPageCopy } from "@/content/dashboard/bot";
import { getProductCreateCopy } from "@/content/dashboard/product-create";
import { getProductEditCopy } from "@/content/dashboard/product-edit";
import { getSettingsPageCopy } from "@/content/dashboard/settings";

export function DashboardAnalyticsPageClient() {
  const locale = useDashboardLocale();
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab");
  return (
    <AnalyticsView
      copy={getAnalyticsPageCopy(locale)}
      locale={locale}
      initialTab={tab ?? undefined}
    />
  );
}

export function DashboardBotPageClient() {
  const locale = useDashboardLocale();
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab");
  return (
    <BotView copy={getBotPageCopy(locale)} locale={locale} initialTab={tab ?? undefined} />
  );
}

export function DashboardSettingsPageClient() {
  const locale = useDashboardLocale();
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab");
  return (
    <SettingsView
      copy={getSettingsPageCopy(locale)}
      locale={locale}
      initialTab={tab ?? undefined}
    />
  );
}

export function DashboardProductEditPageClient() {
  const locale = useDashboardLocale();
  const productId = useDashboardIdParam();
  return (
    <ProductEditView copy={getProductEditCopy(locale)} productId={productId} />
  );
}

export function DashboardProductCreatePageClient() {
  const locale = useDashboardLocale();
  return <ProductCreateView copy={getProductCreateCopy(locale)} />;
}

export function DashboardCategoryEditPageClient() {
  const locale = useDashboardLocale();
  const categoryId = useDashboardIdParam();
  return (
    <CategoryEditView copy={getCategoryEditCopy(locale)} categoryId={categoryId} />
  );
}

export function DashboardCategoryCreatePageClient() {
  const locale = useDashboardLocale();
  return <CategoryCreateView copy={getCategoryCreateCopy(locale)} />;
}

export function DashboardOrderDetailPageClient() {
  const locale = useDashboardLocale();
  const orderId = useDashboardIdParam();
  return (
    <OrderDetailView copy={getOrderDetailCopy(locale)} orderId={orderId} locale={locale} />
  );
}

export function DashboardCustomerEditPageClient() {
  const locale = useDashboardLocale();
  const customerId = useDashboardIdParam();
  return (
    <CustomerEditView
      copy={getCustomerEditCopy(locale)}
      customerId={customerId}
      locale={locale}
    />
  );
}

export function DashboardPlatformBotDetailPageClient() {
  const locale = useDashboardLocale();
  const storeId = useDashboardIdParam("storeId");
  return <PlatformBotDetailView locale={locale} storeId={storeId} />;
}