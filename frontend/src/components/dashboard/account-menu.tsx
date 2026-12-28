"use client";

import {
  Check,
  ChevronLeft,
  ChevronRight,
  Languages,
  LogOut,
  Monitor,
  Moon,
  Sun,
  SunMoon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { DashboardActionSheet } from "@/components/dashboard/dashboard-action-sheet";
import { useTheme } from "@/components/providers/theme-provider";
import type { AccountMenuCopy } from "@/content/dashboard/account-menu";
import { apiFetch } from "@/lib/api-client";
import { clearAuthSessionCookie } from "@/lib/auth-session";
import { cn } from "@/lib/cn";
import { invalidateQueryCache } from "@/lib/query-cache";
import {
  LOCALES,
  LOCALE_NAMES,
  localizePath,
  swapLocaleInPath,
} from "@/lib/locale";
import { writeStoredLocale } from "@/lib/locale-preference";
import { useDashboardMobile } from "@/lib/use-dashboard-mobile";
import type { OkResponse } from "@/types/api";
import type { Locale, ThemePreference } from "@/types/landing";

type AccountMenuProps = {
  copy: AccountMenuCopy;
  locale: Locale;
  open: boolean;
  displayName: string;
  onClose: () => void;
  /** Element that toggles the menu, ignored by the outside click. */
  triggerId?: string;
  /** `up` opens above a wide sidebar button. `beside` opens to the right of the icon rail. */
  placement?: "down" | "up" | "beside";
};

type MenuView = "root" | "language" | "theme";

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  icon: typeof Monitor;
  labelKey: "themeSystem" | "themeLight" | "themeDark";
}> = [
  { value: "system", icon: Monitor, labelKey: "themeSystem" },
  { value: "light", icon: Sun, labelKey: "themeLight" },
  { value: "dark", icon: Moon, labelKey: "themeDark" },
];

export function AccountMenu({
  copy,
  locale,
  open,
  onClose,
  triggerId = "dashboard-account-trigger",
  placement = "down",
}: AccountMenuProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const mobile = useDashboardMobile();
  const isMobile = mobile === true;
  const { preference, setPreference } = useTheme();
  const [view, setView] = useState<MenuView>("root");
  const loginHref = localizePath("/login", locale);
  const localeNames = LOCALE_NAMES[locale];

  useEffect(() => {
    if (!open) setView("root");
  }, [open]);

  useEffect(() => {
    if (!open || isMobile) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target)) return;
      const trigger = document.getElementById(triggerId);
      if (trigger?.contains(target)) return;
      onClose();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (view === "root") onClose();
      else setView("root");
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose, view, isMobile, triggerId]);

  if (!open) return null;

  const preferenceLabel =
    preference === "system"
      ? copy.themeSystem
      : preference === "light"
        ? copy.themeLight
        : copy.themeDark;

  const selectLocale = (next: Locale) => {
    if (next === locale) {
      setView("root");
      return;
    }
    writeStoredLocale(next);
    const nextPath =
      swapLocaleInPath(window.location.pathname, next) +
      window.location.search +
      window.location.hash;
    window.location.assign(nextPath);
  };

  const panelLabel =
    view === "language"
      ? copy.sheetLanguage
      : view === "theme"
        ? copy.sheetTheme
        : copy.fallbackName;

  const logout = () => {
    void (async () => {
      try {
        await apiFetch<OkResponse>("/api/auth/logout", {
          method: "POST",
          skipAuthRefresh: true,
        });
      } catch {
        /* Logout must always clear local session — ignore API errors. */
      } finally {
        invalidateQueryCache();
        clearAuthSessionCookie();
        onClose();
        router.replace(loginHref);
      }
    })();
  };

  const rootBody = (
    <>
      <div className={cn(isMobile ? "py-1" : "p-2")}>
        <button
          type="button"
          className={cn(
            "flex w-full items-center gap-2.5 text-left text-sm font-medium text-ink transition-colors hover:bg-inset",
            isMobile ? "min-h-12 rounded-xl px-3.5 py-3" : "min-h-10 rounded-full px-3",
          )}
          onClick={() => setView("theme")}
        >
          <SunMoon className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden />
          <span className="min-w-0 flex-1">{copy.theme}</span>
          <span className="truncate text-xs text-muted">{preferenceLabel}</span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden />
        </button>

        <button
          type="button"
          className={cn(
            "flex w-full items-center gap-2.5 text-left text-sm font-medium text-ink transition-colors hover:bg-inset",
            isMobile ? "min-h-12 rounded-xl px-3.5 py-3" : "min-h-10 rounded-full px-3",
          )}
          onClick={() => setView("language")}
        >
          <Languages className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden />
          <span className="min-w-0 flex-1">{copy.language}</span>
          <span className="truncate text-xs text-muted">{localeNames[locale]}</span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden />
        </button>

        <div className="my-1 border-t border-border" role="separator" />

        <button
          type="button"
          className={cn(
            "flex w-full items-center gap-2.5 text-left text-sm font-medium text-danger transition-colors hover:bg-inset",
            isMobile ? "min-h-12 rounded-xl px-3.5 py-3" : "min-h-10 rounded-full px-3",
          )}
          onClick={logout}
        >
          <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
          {copy.logout}
        </button>
      </div>
    </>
  );

  const languageBody = (
    <div className={cn(isMobile ? "py-1" : "p-2")}>
      {!isMobile ? (
        <div className="mb-1 flex items-center gap-1 border-b border-border pb-2 pl-0 pr-2 pt-0">
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink"
            aria-label={copy.languageBack}
            onClick={() => setView("root")}
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <h2 className="text-sm font-semibold text-ink">{copy.language}</h2>
        </div>
      ) : null}
      {LOCALES.map((code) => {
        const active = locale === code;
        return (
          <button
            key={code}
            type="button"
            className={cn(
              "flex w-full items-center gap-2.5 text-left text-sm font-medium transition-colors hover:bg-inset",
              isMobile ? "min-h-12 rounded-xl px-3.5 py-3" : "min-h-10 rounded-full px-3",
              active ? "text-ink" : "text-muted hover:text-ink",
            )}
            onClick={() => selectLocale(code)}
          >
            <span className="min-w-0 flex-1">{localeNames[code]}</span>
            {active ? (
              <Check className="h-4 w-4 shrink-0 text-accent" strokeWidth={2.25} aria-hidden />
            ) : null}
          </button>
        );
      })}
    </div>
  );

  const themeBody = (
    <div className={cn(isMobile ? "py-1" : "p-2")}>
      {!isMobile ? (
        <div className="mb-1 flex items-center gap-1 border-b border-border pb-2 pl-0 pr-2 pt-0">
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-ink"
            aria-label={copy.themeBack}
            onClick={() => setView("root")}
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <h2 className="text-sm font-semibold text-ink">{copy.theme}</h2>
        </div>
      ) : null}
      {THEME_OPTIONS.map(({ value, icon: Icon, labelKey }) => {
        const active = preference === value;
        return (
          <button
            key={value}
            type="button"
            className={cn(
              "flex w-full items-center gap-2.5 text-left text-sm font-medium transition-colors hover:bg-inset",
              isMobile ? "min-h-12 rounded-xl px-3.5 py-3" : "min-h-10 rounded-full px-3",
              active ? "text-ink" : "text-muted hover:text-ink",
            )}
            onClick={() => setPreference(value)}
          >
            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
            <span className="min-w-0 flex-1">{copy[labelKey]}</span>
            {active ? (
              <Check className="h-4 w-4 shrink-0 text-accent" strokeWidth={2.25} aria-hidden />
            ) : null}
          </button>
        );
      })}
    </div>
  );

  const body =
    view === "language" ? languageBody : view === "theme" ? themeBody : rootBody;

  if (isMobile) {
    return (
      <DashboardActionSheet
        open={open}
        title={panelLabel}
        onClose={onClose}
        onBack={view === "root" ? undefined : () => setView("root")}
        backLabel={view === "language" ? copy.languageBack : copy.themeBack}
      >
        {body}
      </DashboardActionSheet>
    );
  }

  return (
    <div
      id="dashboard-account-panel"
      ref={panelRef}
      role="dialog"
      aria-label={panelLabel}
      data-dashboard-overlay=""
      className={cn(
        "absolute z-50 overflow-hidden rounded-2xl bg-surface shadow-[0_12px_40px_rgb(0_0_0/0.14)] dark:shadow-[0_12px_40px_rgb(0_0_0/0.45)]",
        placement === "up"
          ? "bottom-[calc(100%+0.5rem)] left-3 right-3"
          : placement === "beside"
            ? "bottom-0 left-[calc(100%+0.5rem)] w-64"
            : "right-0 top-[calc(100%+0.5rem)] w-[min(100vw-1.5rem,16rem)]",
      )}
    >
      {body}
    </div>
  );
}
