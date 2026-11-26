"use client";

import { useState, type ImgHTMLAttributes } from "react";

import {
  mediaDisplayCandidates,
  type MediaSizePreset,
  type MediaVariants,
} from "@/lib/store-media-url";

type MediaImgProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "onError"> & {
  url: string;
  variants?: MediaVariants | null;
  preset: MediaSizePreset;
  quality?: number;
  /** Called once every candidate (variant → CF resize → master) failed. */
  onExhausted?: () => void;
};

/** Plain <img> that walks pre-sized variant → master on error (no broken thumbnails). */
export function MediaImg({
  url,
  variants,
  preset,
  quality,
  onExhausted,
  alt = "",
  loading = "lazy",
  decoding = "async",
  ...rest
}: MediaImgProps) {
  const candidates = url.startsWith("blob:")
    ? [url]
    : mediaDisplayCandidates({ url, variants }, preset, quality);
  const [failed, setFailed] = useState<{ url: string; index: number }>({ url, index: 0 });
  const index = failed.url === url ? failed.index : 0;
  const src = candidates[Math.min(index, candidates.length - 1)];

  if (!src) return null;

  return (
    // eslint-disable-next-line @next/next/no-img-element -- dashboard CDN / same-origin media
    <img
      key={src}
      {...rest}
      src={src}
      alt={alt}
      loading={loading}
      decoding={decoding}
      onError={() => {
        if (index < candidates.length - 1) setFailed({ url, index: index + 1 });
        else onExhausted?.();
      }}
    />
  );
}