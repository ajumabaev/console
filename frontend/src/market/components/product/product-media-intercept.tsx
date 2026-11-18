"use client";

import { ProductMediaView, parseMediaIndex } from "@/market/components/product/product-media-view";
import { useLocalizedRouter } from "@/market/components/ui/localized-link";
import type { GalleryShot } from "@/market/lib/product";

/** Soft-nav intercept of /product/[slug]/media — PDP underneath stays mounted. */
export function ProductMediaIntercept({
  shots,
  initialIndex,
}: {
  shots: GalleryShot[];
  initialIndex: number;
}) {
  const router = useLocalizedRouter();
  const index = parseMediaIndex(String(initialIndex), shots.length);

  return (
    <ProductMediaView
      overlay
      shots={shots}
      initialIndex={index}
      onDismiss={() => router.back()}
    />
  );
}

/** Hard /product/[slug]/media document (reload / direct link). */
export function ProductMediaScreen({
  slug,
  shots,
  initialIndex,
}: {
  slug: string;
  shots: GalleryShot[];
  initialIndex: number;
}) {
  const router = useLocalizedRouter();
  const index = parseMediaIndex(String(initialIndex), shots.length);

  return (
    <ProductMediaView
      shots={shots}
      initialIndex={index}
      onDismiss={() => router.replace(`/product/${slug}`)}
    />
  );
}
