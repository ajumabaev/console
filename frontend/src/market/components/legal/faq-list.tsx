"use client";

import { CaretDown } from "@phosphor-icons/react";
import { useEffect, useId, useState } from "react";

import { cn } from "@/market/lib/cn";
import type { FaqItem } from "@/market/lib/legal";

function FaqItemRow({
  item,
  open,
  last,
  onToggle,
}: {
  item: FaqItem;
  open: boolean;
  last: boolean;
  onToggle: () => void;
}) {
  const panelId = useId();

  return (
    <div id={item.id} className={cn("border-t border-ink/10", last && "border-b")}>
      <button
        type="button"
        className="flex w-full items-start justify-between gap-4 bg-transparent py-4 text-left"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <span className="min-w-0 flex-1 font-display text-[15px] font-bold leading-snug tracking-price text-ink">
          {item.question}
        </span>
        <CaretDown
          weight="bold"
          size={14}
          className={cn(
            "mt-1 shrink-0 text-muted transition-transform duration-300",
            open && "rotate-180 text-ink",
          )}
        />
      </button>
      <div
        className={cn(
          "grid min-h-0 overflow-hidden transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <p
            id={panelId}
            className="pb-5 font-sans text-[13px] font-normal leading-relaxed tracking-body text-muted"
          >
            {item.answer}
          </p>
        </div>
      </div>
    </div>
  );
}

export function FaqList({ items }: { items: FaqItem[] }) {
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    const apply = () => {
      const id = window.location.hash.replace("#", "");
      if (!id) return;
      setOpenId(id);
      requestAnimationFrame(() => {
        document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "instant" });
      });
    };
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, []);

  return (
    <div>
      {items.map((item, index) => (
        <FaqItemRow
          key={item.id}
          item={item}
          open={openId === item.id}
          last={index === items.length - 1}
          onToggle={() => setOpenId((current) => (current === item.id ? null : item.id))}
        />
      ))}
    </div>
  );
}
