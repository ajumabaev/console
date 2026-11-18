"use client";

import { useEffect } from "react";

export const SECTION_NAV_EVENT = "storebox:section-nav";

function scrollToId(id: string, behavior: ScrollBehavior) {
  const el = document.getElementById(id);
  if (!el) return;

  // Full-viewport sections: align top edge to viewport top (no header gap).
  const top = el.getBoundingClientRect().top + window.scrollY;

  window.dispatchEvent(new Event(SECTION_NAV_EVENT));
  window.scrollTo({
    top: Math.max(0, top),
    behavior,
  });
}

/** Hash nav: snap section flush to the top; keep header out of the way. */
export function AnchorScroll() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      const link = target.closest('a[href^="#"]');
      if (!(link instanceof HTMLAnchorElement)) return;

      const href = link.getAttribute("href");
      if (!href || href === "#") return;

      const id = decodeURIComponent(href.slice(1));
      if (!document.getElementById(id)) return;

      event.preventDefault();
      history.pushState(null, "", href);
      scrollToId(id, "smooth");
    };

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    if (!id) return;

    const frame = window.requestAnimationFrame(() => {
      scrollToId(id, "auto");
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return null;
}
