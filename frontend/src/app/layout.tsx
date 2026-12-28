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
import { DEFAULT_LOCALE } from "@/lib/locale";

import "./globals.css";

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

export const metadata: Metadata = {
  title: { absolute: "Console" },
  applicationName: "Console",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48", type: "image/x-icon" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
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
        {/*
          Blocking boots via BootHeadScripts (SSR-only). Inline <script> in RSC
          triggers React 19 client-render warnings and won't re-execute.
        */}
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
