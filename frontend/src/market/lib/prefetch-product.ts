"use client";

import { browserApiPath } from "@/market/lib/api-path";
import {
  MEDIA_WIDTH,
  pickStoreMediaUrl,
  storeMediaObjectKey,
} from "@/lib/store-media-url";
import { mediaUrl, type MediaPayload, type ProductCard, type ProductDetail } from "@/market/lib/catalog";
import { getCurrentLocale } from "@/market/lib/locale-preference";
import { RELATED_PAGE_SIZE } from "@/market/lib/product-constants";
import { isStoreMediaPath, toOptimizerSrc } from "@/market/lib/media-optimizer";
import { markMediaReady } from "@/market/lib/media-ready";
import { touchBoundedSet } from "@/market/lib/bounded-set";
import { isTelegramMobileWebView, shouldPrefetchAllRoutes } from "@/market/lib/mobile-webview";
import {
  fetchQueryCache,
  invalidateQueryCache,
  peekQueryCache,
} from "@/market/lib/query-cache";

const warmedRoutes = new Set<string>();
const warmedApis = new Set<string>();
const warmedImageKeys = new Set<string>();
const preloadedHrefs = new Set<string>();
const MAX_WARM_KEYS = 56;
const MAX_PRELOAD_LINKS = 24;

function maxApiInflight(): number {
  return typeof window !== "undefined" && isTelegramMobileWebView() ? 1 : 2;
}
let apiInflight = 0;
const apiQueue: Array<() => void> = [];

/** Cap parallel image warms — Telegram WebViews choke on decode stampede. */
const MAX_IMG_INFLIGHT = 3;
let imgInflight = 0;
const imgQueue: Array<() => void> = [];

/**
 * Match ProductGalleryCarousel Cover: sizes="100vw" quality={90}.
 * Scroll warm uses 828; priority/tap also warms 1080.
 */
const PDP_IMAGE_WIDTH_SCROLL = 828;
const PDP_IMAGE_WIDTH_PRIORITY = 1080;
const PDP_IMAGE_QUALITY = 90;
/** Hero first; one neighbor optional. */
const PDP_IMAGE_LIMIT = 2;

function pumpApiQueue() {
  while (apiInflight < maxApiInflight() && apiQueue.length > 0) {
    const next = apiQueue.shift();
    if (next) next();
  }
}

function enqueueApiWarm(run: () => Promise<void>) {
  const start = () => {
    apiInflight += 1;
    void run().finally(() => {
      apiInflight -= 1;
      pumpApiQueue();
    });
  };
  if (apiInflight >= maxApiInflight()) {
    apiQueue.push(start);
    return;
  }
  start();
}

function pumpImgQueue() {
  while (imgInflight < MAX_IMG_INFLIGHT && imgQueue.length > 0) {
    const next = imgQueue.shift();
    if (next) next();
  }
}

function enqueueImgWarm(run: () => void) {
  const start = () => {
    imgInflight += 1;
    try {
      run();
    } finally {
      // Decode is async; free slot on next frame so we don't block forever.
      requestAnimationFrame(() => {
        imgInflight = Math.max(0, imgInflight - 1);
        pumpImgQueue();
      });
    }
  };
  if (imgInflight >= MAX_IMG_INFLIGHT) {
    imgQueue.push(start);
    return;
  }
  start();
}

function runWhenIdle(task: () => void) {
  if (typeof window === "undefined") return;
  const ric = (
    window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    }
  ).requestIdleCallback;
  if (typeof ric === "function") {
    ric(task, { timeout: 2500 });
    return;
  }
  window.setTimeout(task, 400);
}

function mediaPath(src: string): string | null {
  return toOptimizerSrc(src);
}

function nextImageHref(path: string, width: number): string {
  return `/_next/image?url=${encodeURIComponent(path)}&w=${width}&q=${PDP_IMAGE_QUALITY}`;
}

function pruneImagePreloadLinks(overflow: number): void {
  if (typeof document === "undefined" || overflow <= 0) return;
  const links = document.head.querySelectorAll<HTMLLinkElement>('link[data-img-preload="1"]');
  for (let i = 0; i < overflow && i < links.length; i += 1) {
    const link = links[i];
    if (link?.href) preloadedHrefs.delete(link.href);
    link?.remove();
  }
}

function ensureImagePreload(href: string): void {
  if (typeof document === "undefined" || preloadedHrefs.has(href)) return;
  touchBoundedSet(preloadedHrefs, href, MAX_PRELOAD_LINKS);
  if (preloadedHrefs.size >= MAX_PRELOAD_LINKS) {
    pruneImagePreloadLinks(preloadedHrefs.size - MAX_PRELOAD_LINKS + 1);
  }
  const link = document.createElement("link");
  link.rel = "preload";
  link.as = "image";
  link.href = href;
  link.dataset.imgPreload = "1";
  document.head.appendChild(link);
}

function loadWarmBitmap(href: string, opts: { priority?: boolean; onReady: () => void }) {
  enqueueImgWarm(() => {
    const img = new Image();
    img.decoding = "async";
    try {
      if (opts.priority) img.fetchPriority = "high";
    } catch {
      /* older WebViews */
    }
    img.onload = opts.onReady;
    img.src = href;
    void img.decode().then(opts.onReady).catch(() => undefined);
  });
}

type WarmMediaInput = string | MediaPayload | null | undefined;

function canonicalMediaUrl(media: WarmMediaInput): string {
  if (!media) return "";
  if (typeof media === "object" && media && "url" in media) {
    return mediaUrl(media);
  }
  return String(media).trim();
}

function warmHref(media: WarmMediaInput, width: number): string {
  if (!media) return "";
  if (typeof media === "object" && media && media.url) {
    return pickStoreMediaUrl(mediaUrl(media), media.variants, width, PDP_IMAGE_QUALITY);
  }
  return pickStoreMediaUrl(canonicalMediaUrl(media), undefined, width, PDP_IMAGE_QUALITY);
}

/** Warm resized store CDN URLs (or Next for demo externals) before navigate. */
function warmImage(media: WarmMediaInput, opts?: { priority?: boolean; width?: number }): void {
  if (typeof window === "undefined") return;
  const canonical = canonicalMediaUrl(media);
  if (!canonical) return;

  const path = mediaPath(canonical);
  const key = storeMediaObjectKey(canonical) || path || canonical;
  const prio = Boolean(opts?.priority);
  const warmKey = `${key}:${prio ? "hi" : "lo"}:${opts?.width ?? "auto"}`;
  if (warmedImageKeys.has(warmKey) && !prio) return;
  touchBoundedSet(warmedImageKeys, warmKey, MAX_WARM_KEYS);
  if (prio) touchBoundedSet(warmedImageKeys, `${key}:lo:auto`, MAX_WARM_KEYS);

  const onReady = () => {
    markMediaReady(canonical);
  };

  try {
    const store = isStoreMediaPath(canonical);
    const widths = opts?.width
      ? [opts.width]
      : prio
        ? [PDP_IMAGE_WIDTH_SCROLL, PDP_IMAGE_WIDTH_PRIORITY]
        : store
          ? [MEDIA_WIDTH.card]
          : [PDP_IMAGE_WIDTH_SCROLL];

    if (path && !store) {
      for (const w of widths) {
        const href = nextImageHref(path, w);
        loadWarmBitmap(href, { priority: prio && w === PDP_IMAGE_WIDTH_PRIORITY, onReady });
        if (prio && w === PDP_IMAGE_WIDTH_PRIORITY) ensureImagePreload(href);
      }
      return;
    }

    for (const w of widths) {
      const href = warmHref(media, w);
      if (!href) continue;
      loadWarmBitmap(href, { priority: prio && w === PDP_IMAGE_WIDTH_PRIORITY, onReady });
      if (prio && w === PDP_IMAGE_WIDTH_PRIORITY) ensureImagePreload(href);
    }
  } catch {
    /* ignore */
  }
}

export function productDetailCacheKey(locale: string, slug: string) {
  return `product:detail:${locale}:${slug}`;
}

export function productRelatedCacheKey(locale: string, slug: string) {
  return `product:related:${locale}:${slug}`;
}

function uniqueMedia(items: Array<WarmMediaInput>): WarmMediaInput[] {
  const out: WarmMediaInput[] = [];
  const seen = new Set<string>();
  for (const raw of items) {
    const url = canonicalMediaUrl(raw);
    if (!url) continue;
    const key = storeMediaObjectKey(url) || url;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(raw ?? url);
  }
  return out;
}

/** Warm the #1 hero at PDP Cover sizes (call on card hover / tap). Optional 2nd quietly. */
export function warmProductHeroImages(items: Array<WarmMediaInput>): void {
  const list = uniqueMedia(items).slice(0, PDP_IMAGE_LIMIT);
  list.forEach((media, i) => warmImage(media, { priority: i === 0 }));
}

/**
 * While browsing a gallery: keep current + neighbors decoded.
 * Default window = current, ±1 (seamless swipe), plus +2 ahead (quiet look-ahead).
 */
export function warmGalleryAround(
  urls: Array<WarmMediaInput>,
  index: number,
  opts?: { ahead?: number; behind?: number },
): void {
  const list = uniqueMedia(urls);
  const n = list.length;
  if (n === 0) return;
  const ahead = Math.max(0, opts?.ahead ?? 2);
  const behind = Math.max(0, opts?.behind ?? 1);
  const i = Math.max(0, Math.min(n - 1, index));
  const order: number[] = [i];
  for (let a = 1; a <= ahead; a++) {
    const idx = i + a;
    if (idx < n) order.push(idx);
  }
  for (let b = 1; b <= behind; b++) {
    const idx = i - b;
    if (idx >= 0) order.push(idx);
  }
  const seen = new Set<number>();
  for (const idx of order) {
    if (seen.has(idx)) continue;
    seen.add(idx);
    const media = list[idx];
    if (media) warmImage(media, { priority: idx === i, width: PDP_IMAGE_WIDTH_PRIORITY });
  }
}

/** True when slide `i` should mount a Cover (current ± radius, no wrap). */
export function isGallerySlideNear(i: number, index: number, count: number, radius = 1): boolean {
  if (count <= 0) return false;
  if (count <= radius * 2 + 1) return true;
  return Math.abs(i - index) <= radius;
}

function uniqueImageMedia(product: ProductDetail): WarmMediaInput[] {
  return uniqueMedia([
    product.cover,
    ...(product.images || []).map((image) => (image?.url ? { ...image, url: image.url } : null)),
  ]);
}

/** Warm PDP route flight + product JSON + hero images before the user taps. */
export function prefetchProductIntent(
  slug: string,
  opts?: {
    coverUrl?: string;
    coverMedia?: MediaPayload | null;
    prefetchRoute?: (href: string) => void;
    /** Skip related warm (scroll IO); keep for hover/tap. */
    includeRelated?: boolean;
  },
): void {
  if (typeof window === "undefined") return;
  const key = slug.trim();
  if (!key) return;

  const locale = getCurrentLocale();
  const routeKey = `${locale}:${key}`;
  const includeRelated = opts?.includeRelated !== false;

  if (!warmedRoutes.has(routeKey)) {
    touchBoundedSet(warmedRoutes, routeKey, MAX_WARM_KEYS);
    if (shouldPrefetchAllRoutes()) {
      try {
        opts?.prefetchRoute?.(`/product/${key}`);
      } catch {
        warmedRoutes.delete(routeKey);
      }
    }
  }

  // Cover from the card is the #1 hero — warm PDP sizes immediately (not card 50vw/q75).
  const warmCover = opts?.coverMedia ?? opts?.coverUrl ?? null;
  if (warmCover) warmImage(warmCover, { priority: true });

  const detailKey = productDetailCacheKey(locale, key);
  const listCover = canonicalMediaUrl(warmCover);
  if (listCover) {
    const cachedDetail = peekQueryCache<ProductDetail>(detailKey);
    const cachedCover = mediaUrl(cachedDetail?.cover);
    if (cachedCover && cachedCover !== listCover) {
      invalidateQueryCache(detailKey);
      warmedApis.delete(routeKey);
    }
  }

  if (warmedApis.has(routeKey)) return;
  touchBoundedSet(warmedApis, routeKey, MAX_WARM_KEYS);

  const headers = {
    Accept: "application/json",
    "Accept-Language": locale,
    "X-Locale": locale,
  };

  enqueueApiWarm(async () => {
    try {
      const product = await fetchQueryCache(detailKey, async () => {
        const res = await fetch(browserApiPath(`/api/catalog/products/${encodeURIComponent(key)}`), {
          headers,
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!res.ok) throw new Error(String(res.status));
        return res.json() as Promise<ProductDetail>;
      });
      const urls = uniqueImageMedia(product).slice(0, PDP_IMAGE_LIMIT);
      urls.forEach((url, i) => warmImage(url, { priority: i === 0 }));
    } catch {
      warmedApis.delete(routeKey);
    }
  });

  if (!includeRelated) return;

  // Related strip — idle only (don't fight first-paint / scroll).
  runWhenIdle(() => {
    void fetchQueryCache(productRelatedCacheKey(locale, key), async () => {
      const res = await fetch(
        browserApiPath(
          `/api/catalog/products/${encodeURIComponent(key)}/related?limit=${RELATED_PAGE_SIZE}`,
        ),
        { headers, credentials: "same-origin", cache: "no-store" },
      );
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { items?: ProductCard[] };
      return (data.items ?? [])
        .filter((item) => item.slug !== key)
        .slice(0, RELATED_PAGE_SIZE);
    }).catch(() => {
      /* warm only */
    });
  });
}

type PrefetchObserverEntry = {
  el: Element;
  onVisible: () => void;
};

/**
 * Shared IO: warm PDP when a card is near the fold (StarPay-like band, not 1.5× viewport).
 */
let sharedIo: IntersectionObserver | null = null;
const observed = new WeakMap<Element, PrefetchObserverEntry>();

function getSharedPrefetchObserver(): IntersectionObserver | null {
  if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") {
    return null;
  }
  if (sharedIo) return sharedIo;
  sharedIo = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const meta = observed.get(entry.target);
        if (!meta) continue;
        sharedIo?.unobserve(entry.target);
        observed.delete(entry.target);
        meta.onVisible();
      }
    },
    {
      // Align with infinite-scroll IO — enough ahead, no stampede.
      rootMargin: "480px 0px",
      threshold: 0,
    },
  );
  return sharedIo;
}

/** Observe a product card (or any link root) for viewport/scroll prefetch. */
export function observeProductPrefetch(el: Element | null, onVisible: () => void): () => void {
  if (!el) return () => undefined;
  const io = getSharedPrefetchObserver();
  if (!io) {
    onVisible();
    return () => undefined;
  }
  observed.set(el, { el, onVisible });
  io.observe(el);
  return () => {
    io.unobserve(el);
    observed.delete(el);
  };
}
