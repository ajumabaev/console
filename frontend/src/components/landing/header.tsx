"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { SECTION_NAV_EVENT } from "@/components/landing/anchor-scroll";
import { LanguageSwitcher } from "@/components/landing/language-switcher";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/cn";
import { resolveHref } from "@/lib/href";
import type { LandingContent, Locale } from "@/types/landing";

type HeaderProps = {
  content: LandingContent["header"];
  homeHref: string;
  locale: Locale;
};

const SCROLL_FALLBACK_PX = 24;
const DIRECTION_DELTA = 6;

export function Header({ content, homeHref, locale }: HeaderProps) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);
  const navLockUntil = useRef(0);

  useEffect(() => {
    const supportsScrollTimeline =
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("animation-timeline", "scroll(root)");

    lastY.current = window.scrollY;

    const onSectionNav = () => {
      navLockUntil.current = Date.now() + 900;
      setHidden(true);
      setOpen(false);
    };

    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastY.current;
      const locked = Date.now() < navLockUntil.current;

      if (!supportsScrollTimeline) {
        setScrolled(y > SCROLL_FALLBACK_PX);
      }

      if (locked) {
        lastY.current = y;
        return;
      }

      if (y < 48) {
        setHidden(false);
      } else if (delta > DIRECTION_DELTA) {
        setHidden(true);
        setOpen(false);
      } else if (delta < -DIRECTION_DELTA) {
        setHidden(false);
      }

      lastY.current = y;
    };

    onScroll();
    window.addEventListener(SECTION_NAV_EVENT, onSectionNav);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener(SECTION_NAV_EVENT, onSectionNav);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onResize = () => {
      if (window.matchMedia("(min-width: 768px)").matches) setOpen(false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open]);

  const ctaHref = resolveHref(content.cta.href, locale);

  return (
    <header
      className={cn(
        "storebox-header-scroll-bg fixed inset-x-0 top-0 z-50",
        "transition-transform duration-300 ease-out will-change-transform",
        scrolled && "is-scrolled",
        open && "bg-canvas",
        hidden && !open ? "-translate-y-full" : "translate-y-0",
      )}
    >
      <div className="flex h-[var(--header-h)] items-center">
        <Container className="flex h-full w-full items-center justify-between gap-4">
          <Logo alt={content.logoAlt} href={homeHref} size="md" priority />

          <nav className="hidden items-center gap-8 md:flex" aria-label="Main">
            {content.nav.map((item) => (
              <a
                key={item.id}
                href={item.href}
                className="text-sm font-medium text-muted transition-colors hover:text-ink"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <LanguageSwitcher locale={locale} />
            <Button href={ctaHref} variant="primary">
              {content.cta.label}
            </Button>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <LanguageSwitcher locale={locale} />
            <button
              type="button"
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full bg-surface/80"
              aria-expanded={open}
              aria-controls="mobile-nav"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? (
                <X className="h-5 w-5" strokeWidth={1.75} />
              ) : (
                <Menu className="h-5 w-5" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </Container>
      </div>

      <div
        id="mobile-nav"
        className={cn(
          "border-t border-border bg-canvas md:hidden",
          open ? "block" : "hidden",
        )}
      >
        <Container className="flex flex-col gap-1 py-3 pb-4">
          {content.nav.map((item) => (
            <a
              key={item.id}
              href={item.href}
              className="rounded-full px-3 py-2.5 text-sm font-medium text-ink hover:bg-surface"
              onClick={() => setOpen(false)}
            >
              {item.label}
            </a>
          ))}
          <div className="mt-2 flex flex-col gap-2 pt-3">
            {/* Language stays in the header bar (own dropdown) — not duplicated here. */}
            <Button href={ctaHref} variant="primary" className="w-full">
              {content.cta.label}
            </Button>
          </div>
        </Container>
      </div>
    </header>
  );
}
