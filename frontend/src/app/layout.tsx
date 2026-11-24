import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";

import { NetworkGuard } from "@/components/network-guard";
import {
  BootBodyScripts,
  BootHeadScripts,
} from "@/components/providers/boot-scripts";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { ToastProvider } from "@/components/toast/toast-provider";
import { getLandingContent } from "@/content/landing";
import { CF_BOOT_SCRIPT_PROPS } from "@/lib/cf-boot";
import { DEFAULT_LOCALE } from "@/lib/locale";
import { dashboardScrollLockBootScript } from "@/lib/dashboard-boot-script";
import { themeBootScript } from "@/lib/theme-boot-script";
import {
  MARKET_LOCALE_BOOT,
  MARKET_POINTER_BOOT,
  MARKET_SHOP_LIGHT_BOOT,
  MARKET_TG_SHELL,
} from "@/market/lib/boot-scripts";

import "./globals.css";
import "@/market/styles/shop.css";

const display = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-display",
  display: "swap",
});

const body = Inter({
  subsets: ["latin", "latin-ext", "cyrillic"],
  variable: "--font-body",
  display: "swap",
});

const defaultContent = getLandingContent(DEFAULT_LOCALE);
const SITE_NAME = "StoreBox";

export const metadata: Metadata = {
  metadataBase: new URL(defaultContent.meta.siteUrl),
  title: {
    default: defaultContent.meta.title,
    template: `%s | ${SITE_NAME}`,
  },
  description: defaultContent.meta.description,
  applicationName: SITE_NAME,
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48", type: "image/x-icon" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: defaultContent.meta.title,
    description: defaultContent.meta.description,
    images: [
      {
        url: "/web-app-manifest-512x512.png",
        width: 512,
        height: 512,
        alt: SITE_NAME,
      },
    ],
  },
  twitter: {
    card: "summary",
    title: defaultContent.meta.title,
    description: defaultContent.meta.description,
    images: ["/web-app-manifest-512x512.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FFFFFF",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={DEFAULT_LOCALE} data-scroll-behavior="auto" suppressHydrationWarning>
      <head>
        {/* Blocking boots only: CF_BOOT_SCRIPT_PROPS opts out of Rocket Loader.
            Never put data-cfasync on Next /_next/static chunks — RL should defer those.
            Do NOT put React-owned className on <html>: hydration would wipe boot-added `dark`. */}
        <script
          id="storebox-theme-boot"
          {...CF_BOOT_SCRIPT_PROPS}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: themeBootScript }}
        />
        {/* Dashboard scroll lock — root head only (nested layouts cannot emit scripts). */}
        <script
          id="storebox-dashboard-scroll-lock"
          {...CF_BOOT_SCRIPT_PROPS}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: dashboardScrollLockBootScript }}
        />
        {/* Market Mini App — same early boot as NikoVella (no-op outside Telegram). */}
        <script
          src="https://telegram.org/js/telegram-web-app.js"
          {...CF_BOOT_SCRIPT_PROPS}
        />
        <script
          {...CF_BOOT_SCRIPT_PROPS}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: MARKET_POINTER_BOOT }}
        />
        <script
          {...CF_BOOT_SCRIPT_PROPS}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: MARKET_LOCALE_BOOT }}
        />
        <script
          {...CF_BOOT_SCRIPT_PROPS}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: MARKET_SHOP_LIGHT_BOOT }}
        />
        <script
          {...CF_BOOT_SCRIPT_PROPS}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: MARKET_TG_SHELL }}
        />
        <BootHeadScripts />
      </head>
      <body
        className={`${display.variable} ${body.variable} min-h-dvh bg-canvas text-ink`}
        suppressHydrationWarning
      >
        <ThemeProvider>
          <ToastProvider>
            <NetworkGuard>{children}</NetworkGuard>
          </ToastProvider>
        </ThemeProvider>
        <BootBodyScripts />
      </body>
    </html>
  );
}
