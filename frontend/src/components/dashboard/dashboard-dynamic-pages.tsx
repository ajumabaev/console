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
import { PlatformBotsView } from "@/components/dashboard/platform-bots-view";
import { PlatformStoresView } from "@/components/dashboard/platform-stores-view";
import { CategoriesView } from "@/components/dashboard/categories-view";
import { CustomersView } from "@/components/dashboard/customers-view";
import { NotificationsPageView } from "@/components/dashboard/notifications-page-view";
import { OrdersView } from "@/components/dashboard/orders-view";
import { OverviewView } from "@/components/dashboard/overview-view";
import { ProductsView } from "@/components/dashboard/products-view";
import {
  useDashboardIdParam,
  useDashboardLocale,
} from "@/components/dashboard/dashboard-route-page";
import { getDashboardCopy } from "@/content/dashboard/messages";
import { getCategoriesPageCopy } from "@/content/dashboard/categories";
import { getCustomersPageCopy } from "@/content/dashboard/customers";
import { getOrdersPageCopy } from "@/content/dashboard/orders";
import { getProductsPageCopy } from "@/content/dashboard/products";
import { getCategoryCreateCopy } from "@/content/dashboard/category-create";
import { getCategoryEditCopy } from "@/content/dashboard/category-edit";
import { getCustomerEditCopy } from "@/content/dashboard/customer-edit";
import { getOrderDetailCopy } from "@/content/dashboard/order-detail";
import { getAnalyticsPageCopy } from "@/content/dashboard/analytics";
import { getBotPageCopy } from "@/content/dashboard/bot";
import { getProductCreateCopy } from "@/content/dashboard/product-create";
import { getProductEditCopy } from "@/content/dashboard/product-edit";
import { getSettingsPageCopy } from "@/content/dashboard/settings";

export function DashboardOverviewPageClient() {
  const locale = useDashboardLocale();
  return <OverviewView copy={getDashboardCopy(locale)} locale={locale} />;
}

export function DashboardOrdersPageClient() {
  const locale = useDashboardLocale();
  return <OrdersView copy={getOrdersPageCopy(locale)} locale={locale} />;
}

export function DashboardProductsPageClient() {
  const locale = useDashboardLocale();
  return <ProductsView copy={getProductsPageCopy(locale)} locale={locale} />;
}

export function DashboardCategoriesPageClient() {
  const locale = useDashboardLocale();
  return <CategoriesView copy={getCategoriesPageCopy(locale)} locale={locale} />;
}

export function DashboardCustomersPageClient() {
  const locale = useDashboardLocale();
  return <CustomersView copy={getCustomersPageCopy(locale)} locale={locale} />;
}

export function DashboardPlatformBotsPageClient() {
  const locale = useDashboardLocale();
  return <PlatformBotsView locale={locale} />;
}

export function DashboardPlatformStoresPageClient() {
  const locale = useDashboardLocale();
  return <PlatformStoresView locale={locale} />;
}

export function DashboardNotificationsPageClient() {
  const locale = useDashboardLocale();
  return <NotificationsPageView locale={locale} />;
}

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