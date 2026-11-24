import type { ReactNode } from "react";

import { AnalyticsRouteTracker } from "@/market/components/analytics/analytics-route-tracker";
import { ChannelSubscribeSheet } from "@/market/components/channel-subscribe-sheet";
import { DevToolsRoot } from "@/market/components/dev/dev-tools-root";
import { ContactDrawer } from "@/market/components/drawers/contact-drawer";
import { InfoModals } from "@/market/components/drawers/info-modals";
import { RouteWarmup } from "@/market/components/layout/route-warmup";
import { ShopSpeculationPolicy } from "@/market/components/layout/shop-speculation-policy";
import { ShopChrome } from "@/market/components/layout/shop-chrome";
import { NetworkGuard } from "@/market/components/network-guard";
import { TelegramBackButton } from "@/market/components/telegram-back-button";

export function SiteShell({
  children,
  media,
}: {
  children: ReactNode;
  search?: ReactNode;
  media?: ReactNode;
}) {
  const mediaIntercept = media != null;

  return (
    <div className="app-shell min-h-dvh bg-cream text-ink">
      <NetworkGuard>
        <DevToolsRoot>
          <ShopSpeculationPolicy />
          <RouteWarmup />
          <TelegramBackButton />
          <AnalyticsRouteTracker />
          <ShopChrome mediaIntercept={mediaIntercept}>{children}</ShopChrome>
          {media}
          <ContactDrawer />
          <InfoModals />
          <ChannelSubscribeSheet />
        </DevToolsRoot>
      </NetworkGuard>
    </div>
  );
}
