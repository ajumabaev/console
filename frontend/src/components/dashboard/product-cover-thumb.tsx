"use client";

import { cn } from "@/lib/cn";
import { mediaDisplayUrl, type MediaVariants } from "@/lib/store-media-url";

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
  const src = mediaDisplayUrl(
    { url: (coverUrl || "").trim(), variants: coverVariants ?? undefined },
    "thumb",
    72,
  );
  const initial = (name.trim().slice(0, 1) || "?").toUpperCase();
  const fallbackTone = (tone || "").trim() || FALLBACK_TONE;

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- dashboard CDN / same-origin media
      <img
        src={src}
        alt=""
        className={cn(
          "h-10 w-10 shrink-0 rounded-lg object-cover bg-inset",
          className,
        )}
        loading="lazy"
        decoding="async"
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