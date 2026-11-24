import { Cover } from "@/market/components/media/cover";
import { cn } from "@/market/lib/cn";

/** Product bitmap frame — market always uses 1:1 (catalog, cart, checkout, orders, PDP). */
export function ProductImage({
  src,
  alt,
  sizes,
  quality,
  filtered,
  priority,
  className,
  frameClassName,
  emptyClassName = "bg-stone",
}: {
  src: string;
  alt: string;
  sizes?: string;
  quality?: number;
  filtered?: boolean;
  priority?: boolean;
  /** Extra classes on the 1:1 frame (e.g. rounded-card, fixed thumb width). */
  className?: string;
  frameClassName?: string;
  emptyClassName?: string;
}) {
  return (
    <div
      className={cn(
        "relative aspect-square overflow-hidden",
        emptyClassName,
        frameClassName,
        className,
      )}
    >
      {src ? (
        <Cover
          src={src}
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