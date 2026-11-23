import { cache } from "react";
import { headers } from "next/headers";

import { setActiveStoreSlug, storeSlugFromPathname } from "@/market/lib/store-slug";

const SLUG_HEADER = "x-storebox-store-slug";
const PATH_HEADER = "x-storebox-pathname";

/**
 * Store slug for the current RSC / server fetch (NikoVella had single-tenant APIs;
 * we must not rely on a global mutable between concurrent `/s/{slug}` requests).
 */
export const getServerStoreSlug = cache(async (): Promise<string | null> => {
  try {
    const h = await headers();
    const fromHeader = (h.get(SLUG_HEADER) || "").trim().toLowerCase();
    if (fromHeader) {
      setActiveStoreSlug(fromHeader);
      return fromHeader;
    }
    const pathname = h.get(PATH_HEADER) || "";
    const fromPath = pathname ? storeSlugFromPathname(pathname) : null;
    if (fromPath) {
      setActiveStoreSlug(fromPath);
      return fromPath;
    }
  } catch {
    /* outside request scope */
  }
  return null;
});