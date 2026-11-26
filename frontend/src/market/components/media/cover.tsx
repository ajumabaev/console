"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

import {
  mediaDisplayUrl,
  type MediaSizePreset,
  type MediaVariants,
} from "@/lib/store-media-url";
import { cn } from "@/market/lib/cn";
import { isStoreMediaPath, toOptimizerSrc } from "@/market/lib/media-optimizer";
import { isMediaReady, markMediaReady } from "@/market/lib/media-ready";

/**
 * Product / catalog bitmap (StarPay media-ready parity).
 * Stone only while nothing is visible — avoid blank holes and remount flash.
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
  const displaySrc =
    storeMedia && canonical
      ? mediaDisplayUrl({ url: canonical, variants }, preset, quality)
      : canonical;
  const optimized = canonical && !storeMedia ? toOptimizerSrc(canonical) : null;
  const paintSrc = storeMedia ? displaySrc || canonical : optimized || canonical || "";
  const sessionReady = Boolean(
    paintSrc && (isMediaReady(paintSrc) || isMediaReady(canonical)),
  );
  const [cached, setCached] = useState(sessionReady);
  const [painted, setPainted] = useState(sessionReady);
  const [optimizerFailed, setOptimizerFailed] = useState(false);

  useEffect(() => {
    const ready = isMediaReady(paintSrc) || isMediaReady(canonical);
    if (ready) {
      setCached(true);
      setPainted(true);
      return;
    }
    setPainted(false);
    setOptimizerFailed(false);
    setCached(false);
  }, [paintSrc, canonical]);

  if (!canonical) {
    return <div className={cn("h-full w-full bg-surface", className)} aria-hidden />;
  }

  const reveal = () => {
    markMediaReady(paintSrc);
    markMediaReady(canonical);
    setPainted(true);
    setCached(true);
  };

  const visible = painted || cached;
  const photoClass = filtered ? "editorial-photo" : undefined;

  /** Already decoded this session — skip Next optimizer (avoids new width URL on back-nav). */
  if (sessionReady || (visible && cached && isMediaReady(canonical))) {
    const direct = storeMedia ? paintSrc : optimized || canonical;
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        key={direct}
        src={direct}
        alt={alt}
        decoding="async"
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        className={cn(
          "absolute inset-0 h-full w-full object-cover",
          photoClass,
          className,
        )}
      />
    );
  }

  if (optimized && !optimizerFailed) {
    return (
      <>
        {!visible ? <div className="absolute inset-0 bg-stone" aria-hidden /> : null}
        <Image
          key={optimized}
          src={optimized}
          alt={alt}
          fill
          priority={priority}
          sizes={sizes}
          quality={quality}
          onLoad={reveal}
          onError={() => setOptimizerFailed(true)}
          className={cn(
            "object-cover",
            photoClass,
            !cached && "transition-opacity duration-150",
            visible ? "opacity-100" : "opacity-0",
            className,
          )}
        />
      </>
    );
  }

  return (
    <>
      {!visible ? <div className="absolute inset-0 bg-stone" aria-hidden /> : null}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={paintSrc}
        src={paintSrc || canonical}
        alt={alt}
        decoding="async"
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        onLoad={reveal}
        className={cn(
          "absolute inset-0 h-full w-full object-cover",
          photoClass,
          !cached && "transition-opacity duration-150",
          visible ? "opacity-100" : "opacity-0",
          className,
        )}
      />
    </>
  );
}