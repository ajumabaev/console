import { ProductPageSkeleton } from "@/market/components/ui/skeleton";

/** Stack route soft-nav — never a blank main while RSC loads. */
export default function ShopSegmentLoading() {
  return <ProductPageSkeleton />;
}