"use client";

import { useState } from "react";

import { cn } from "@/lib/cn";
import type { MediaVariants } from "@/lib/store-media-url";
import { MediaImg } from "@/components/dashboard/media-img";

type ProductCoverThumbProps = {
  name: string;
  coverUrl?: string | null;
  coverVariants?: MediaVariants | null;
  tone?: string | null;
  className?: string;
};

const FALLBACK_TONE = "#71717a";

export function ProductCoverThumb({
  name,
  coverUrl,
  coverVariants,
  tone = FALLBACK_TONE,
  className,
}: ProductCoverThumbProps) {
  const url = (coverUrl || "").trim();
  const [brokenUrl, setBrokenUrl] = useState("");
  const initial = (name.trim().slice(0, 1) || "?").toUpperCase();
  const fallbackTone = (tone || "").trim() || FALLBACK_TONE;

  if (url && brokenUrl !== url) {
    return (
      <MediaImg
        url={url}
        variants={coverVariants}
        preset="thumb"
        quality={72}
        width={40}
        height={40}
        onExhausted={() => setBrokenUrl(url)}
        className={cn("h-10 w-10 shrink-0 rounded-lg object-cover bg-inset", className)}
      />
    );
  }

  return (
    <span
      className={cn(
        "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white",
        className,
      )}
      style={{ backgroundColor: fallbackTone }}
      aria-hidden
    >
      {initial}
    </span>
  );
}