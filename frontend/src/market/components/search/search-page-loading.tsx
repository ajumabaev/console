"use client";

import { MagnifyingGlass, X } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";

import { SearchResultsSkeleton } from "@/market/components/ui/skeleton";
import { dictionaries } from "@/market/lib/i18n";
import { cn } from "@/market/lib/cn";
import { useClientLocale } from "@/market/lib/use-client-locale";

function readQueryFromUrl() {
  if (typeof window === "undefined") return "";
  return (new URLSearchParams(window.location.search).get("q") || "").trim();
}

/** Search route loading shell — plain rounded input + results skeleton. */
export function SearchPageLoading() {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    setDraft(readQueryFromUrl());
  }, []);

  const filled = draft.length > 0;

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  return (
    <main
      className="bg-cream pb-8"
      style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + var(--tg-safe-top, 0px))" }}
    >
      <div className="site-wrap pt-4">
        <form className="relative" onSubmit={(event) => event.preventDefault()}>
          <MagnifyingGlass
            weight="regular"
            size={18}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <input
            ref={inputRef}
            id="search-field"
            type="search"
            enterKeyHint="search"
            inputMode="search"
            value={draft}
            placeholder={t.searchPlaceholder}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-label={t.searchPlaceholder}
            className={cn(
              "h-12 w-full appearance-none rounded-full border-0 bg-stone px-11 py-0",
              "font-sans text-[14px] font-normal tracking-wide text-ink outline-none",
              "placeholder:text-muted",
              filled ? "pr-11" : "pr-4",
            )}
            onChange={(event) => setDraft(event.target.value)}
          />
          {filled ? (
            <button
              type="button"
              aria-label={t.closeDrawer}
              className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-cream hover:text-ink"
              onClick={() => {
                setDraft("");
                inputRef.current?.focus();
              }}
            >
              <X weight="bold" size={16} />
            </button>
          ) : null}
        </form>
      </div>

      <SearchResultsSkeleton mode={filled ? "results" : "desired"} />
    </main>
  );
}
