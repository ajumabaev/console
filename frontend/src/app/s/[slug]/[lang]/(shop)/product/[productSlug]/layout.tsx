import type { ReactNode } from "react";

/** Prerender on demand + cache (ISR): keeps soft navigation and prefetch off the dynamic render path. */
export function generateStaticParams() {
  return [];
}

export default function ParamStaticLayout({ children }: { children: ReactNode }) {
  return children;
}