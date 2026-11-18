import type { Ref } from "react";

type Props = {
  ref?: Ref<HTMLDivElement | null>;
  active: boolean;
};

export function InfiniteScrollAnchor({ ref, active }: Props) {
  if (!active) return null;
  return <div ref={ref} className="pointer-events-none h-16 w-full shrink-0" aria-hidden />;
}
