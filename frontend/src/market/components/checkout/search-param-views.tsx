"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { DeliveryAddressSearchView } from "@/market/components/checkout/delivery-address-search-view";
import { PickupSearchView } from "@/market/components/checkout/pickup-search-view";

/**
 * `?q=` is read on the client so the route stays static (a server `searchParams`
 * read would force a dynamic render on every navigation).
 */
function useInitialQuery(): string {
  return (useSearchParams().get("q") || "").trim();
}

function DeliverySearchInner() {
  return <DeliveryAddressSearchView initialQuery={useInitialQuery()} />;
}

function PickupSearchInner() {
  return <PickupSearchView initialQuery={useInitialQuery()} />;
}

export function DeliverySearchPageClient() {
  return (
    <Suspense fallback={null}>
      <DeliverySearchInner />
    </Suspense>
  );
}

export function PickupSearchPageClient() {
  return (
    <Suspense fallback={null}>
      <PickupSearchInner />
    </Suspense>
  );
}
