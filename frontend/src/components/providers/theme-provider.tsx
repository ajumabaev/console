"use client";

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  applyThemeClass,
  persistThemePreference,
  readStoredPreference,
  resolveTheme,
  subscribeSystemTheme,
} from "@/lib/theme";
import type { ThemeMode, ThemePreference } from "@/types/landing";

type ThemeContextValue = {
  theme: ThemeMode;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readDomTheme(): ThemeMode {
  if (typeof document === "undefined") return "light";
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

type ThemeProviderProps = {
  children: ReactNode;
};

export function ThemeProvider({ children }: ThemeProviderProps) {
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const [theme, setTheme] = useState<ThemeMode>(readDomTheme);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const path = typeof window !== "undefined" ? window.location.pathname || "" : "";
    if (path.startsWith("/s/")) {
      setPreferenceState("light");
      setTheme("light");
      applyThemeClass("light");
      setReady(true);
      return;
    }

    const stored = readStoredPreference();
    const resolved = resolveTheme(stored);
    setPreferenceState(stored);
    setTheme(resolved);
    applyThemeClass(resolved);
    setReady(true);

    return subscribeSystemTheme((systemTheme) => {
      if (readStoredPreference() !== "system") return;
      setTheme(systemTheme);
      applyThemeClass(systemTheme);
    });
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    persistThemePreference(next);
    const resolved = resolveTheme(next);
    setTheme(resolved);
    applyThemeClass(resolved);
  }, []);

  const value = useMemo(
    () => ({ theme, preference, setPreference }),
    [theme, preference, setPreference],
  );

  return (
    <ThemeContext.Provider value={value}>
      <div
        suppressHydrationWarning
        data-theme-ready={ready ? "1" : "0"}
        data-theme-preference={preference}
      >
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}
