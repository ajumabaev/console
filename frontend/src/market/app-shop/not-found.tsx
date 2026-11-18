"use client";

import { useEffect } from "react";

import { useLocalizedRouter } from "@/market/components/ui/localized-link";

/** Shop-scoped 404 → home. */
export default function ShopNotFoundPage() {
  const router = useLocalizedRouter();

  useEffect(() => {
    router.replace("/");
  }, [router]);

  return null;
}
