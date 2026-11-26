import type { MediaSizePreset } from "@/lib/store-media-url";
import { Cover } from "@/market/components/media/cover";
import type { MediaPayload } from "@/market/lib/catalog";
import { mediaUrl } from "@/market/lib/catalog";
import { cn } from "@/market/lib/cn";

/** Product bitmap frame — market always uses 1:1 (catalog, cart, checkout, orders, PDP). */
export function ProductImage({
  src,
  cover,
  alt,
  sizes,
  quality,
  filtered,
  priority,
  preset = "card",
  className,
  frameClassName,
  emptyClassName = "bg-stone",
}: {
  src?: string;
  cover?: MediaPayload;
  alt: string;
  sizes?: string;
  quality?: number;
  filtered?: boolean;
  priority?: boolean;
  preset?: MediaSizePreset;
  /** Extra classes on the 1:1 frame (e.g. rounded-card, fixed thumb width). */
  className?: string;
  frameClassName?: string;
  emptyClassName?: string;
}) {
  const resolvedSrc = (cover ? mediaUrl(cover) : src || "").trim();
  const variants = cover?.variants;
  return (
    <div
      className={cn(
        "relative aspect-square overflow-hidden",
        emptyClassName,
        frameClassName,
        className,
      )}
    >
      {resolvedSrc ? (
        <Cover
          src={resolvedSrc}
          variants={variants}
          preset={preset}
          alt={alt}
          sizes={sizes}
          quality={quality}
          filtered={filtered}
          priority={priority}
        />
      ) : (
        <div className={cn("h-full w-full", emptyClassName)} aria-hidden />
      )}
    </div>
  );
}