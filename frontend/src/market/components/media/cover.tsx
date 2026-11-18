"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

import { cn } from "@/market/lib/cn";
import { isMediaReady, markMediaReady } from "@/market/lib/media-ready";

function optimizerSrc(src: string): string | null {
  if (!src) return null;
  if (src.startsWith("/")) return src;
  try {
    const url = new URL(src);
    if (url.pathname.startsWith("/media")) {
      return `${url.pathname}${url.search}`;
    }
  } catch {
    return null;
  }
  return null;
}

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
}: {
  src: string;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  quality?: number;
  /** Apply editorial filter (PDP hero only — skip on grid for scroll GPU). */
  filtered?: boolean;
}) {
  const optimized = src ? optimizerSrc(src) : null;
  const paintSrc = optimized || src || "";
  const [cached, setCached] = useState(() => Boolean(paintSrc && isMediaReady(paintSrc)));
  const [painted, setPainted] = useState(false);

  useEffect(() => {
    setPainted(false);
    setCached(Boolean(paintSrc && isMediaReady(paintSrc)));
  }, [paintSrc]);

  if (!src) {
    return <div className={cn("h-full w-full bg-surface", className)} aria-hidden />;
  }

  const reveal = () => {
    markMediaReady(paintSrc);
    markMediaReady(src);
    setPainted(true);
    setCached(true);
  };

  const visible = painted || cached;
  const photoClass = filtered ? "editorial-photo" : undefined;

  if (optimized) {
    return (
      <>
        {!visible ? <div className="absolute inset-0 bg-stone" aria-hidden /> : null}
        <Image
          src={optimized}
          alt={alt}
          fill
          priority={priority}
          sizes={sizes}
          quality={quality}
          onLoad={reveal}
          onLoadingComplete={reveal}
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
        src={src}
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
