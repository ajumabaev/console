"use client";

import Image from "next/image";
import { useMemo, useState } from "react";

import {
  mediaDisplayCandidates,
  type MediaSizePreset,
  type MediaVariants,
} from "@/lib/store-media-url";
import { cn } from "@/market/lib/cn";
import { isStoreMediaPath, toOptimizerSrc } from "@/market/lib/media-optimizer";
import { markMediaReady, retainDecodedImage, useMediaReady } from "@/market/lib/media-ready";

/**
 * Product / catalog bitmap (StarPay media-ready parity).
 * Stone only while nothing is visible — avoid blank holes and remount flash.
 * Store media: pre-sized CDN variant → (optional CF resize) → master, walked on error.
 */
export function Cover({
  src,
  alt,
  className,
  sizes = "(min-width: 1024px) 22vw, 50vw",
  priority = false,
  quality = 75,
  filtered = false,
  preset = "card",
  variants,
}: {
  src: string;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  quality?: number;
  /** Apply editorial filter (PDP hero only — skip on grid for scroll GPU). */
  filtered?: boolean;
  preset?: MediaSizePreset;
  variants?: MediaVariants;
}) {
  const canonical = (src || "").trim();
  const storeMedia = isStoreMediaPath(canonical);
  const candidates = useMemo(
    () =>
      storeMedia
        ? mediaDisplayCandidates({ url: canonical, variants }, preset, quality)
        : [],
    [canonical, preset, quality, storeMedia, variants],
  );
  const optimized = canonical && !storeMedia ? toOptimizerSrc(canonical) : null;

  // Failure state is tied to the source it belongs to — new src resets it without an effect.
  const [failure, setFailure] = useState<{ src: string; index: number; optimizer: boolean }>({
    src: canonical,
    index: 0,
    optimizer: false,
  });
  const current = failure.src === canonical ? failure : { src: canonical, index: 0, optimizer: false };

  const cached = useMediaReady(canonical);
  const [loadedSrc, setLoadedSrc] = useState("");

  if (!canonical) {
    return <div className={cn("h-full w-full bg-surface", className)} aria-hidden />;
  }

  const useOptimizer = Boolean(optimized) && !current.optimizer;
  const paintSrc = storeMedia
    ? candidates[Math.min(current.index, Math.max(0, candidates.length - 1))] || canonical
    : useOptimizer
      ? (optimized as string)
      : canonical;
  const visible = cached || loadedSrc === paintSrc;
  const photoClass = filtered ? "editorial-photo" : undefined;

  const reveal = (img?: HTMLImageElement | null) => {
    markMediaReady(canonical);
    retainDecodedImage(img);
    setLoadedSrc(paintSrc);
  };

  const onError = () => {
    if (useOptimizer) {
      setFailure({ src: canonical, index: current.index, optimizer: true });
      return;
    }
    if (storeMedia && current.index < candidates.length - 1) {
      setFailure({ src: canonical, index: current.index + 1, optimizer: current.optimizer });
    }
  };

  // SSR <img> may finish before hydration attaches onLoad/onError.
  const settleIfComplete = (img: HTMLImageElement | null) => {
    if (!img || !img.complete || loadedSrc === paintSrc) return;
    if (img.naturalWidth > 0) reveal(img);
    else onError();
  };

  const imageClass = cn(
    "object-cover",
    photoClass,
    !cached && "transition-opacity duration-150",
    visible ? "opacity-100" : "opacity-0",
    className,
  );

  return (
    <>
      {!visible ? <div className="absolute inset-0 bg-stone" aria-hidden /> : null}
      {useOptimizer ? (
        <Image
          key={paintSrc}
          src={paintSrc}
          alt={alt}
          fill
          priority={priority}
          sizes={sizes}
          quality={quality}
          onLoad={(event) => reveal(event.currentTarget)}
          onError={onError}
          className={imageClass}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={paintSrc}
          ref={settleIfComplete}
          src={paintSrc}
          alt={alt}
          decoding="async"
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          onLoad={(event) => reveal(event.currentTarget)}
          onError={onError}
          className={cn("absolute inset-0 h-full w-full", imageClass)}
        />
      )}
    </>
  );
}