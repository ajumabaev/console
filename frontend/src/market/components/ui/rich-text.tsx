"use client";

import { cn } from "@/market/lib/cn";
import { looksLikeHtml, sanitizeRichTextHtml } from "@/market/lib/rich-text";

export function RichText({
  html,
  className,
  as: Comp = "div",
}: {
  html: string;
  className?: string;
  as?: "div" | "section";
}) {
  const text = (html || "").trim();
  if (!text) return null;

  if (!looksLikeHtml(text)) {
    return <Comp className={cn(className, "whitespace-pre-line")}>{text}</Comp>;
  }

  return (
    <Comp
      className={cn("rich-text-content", className)}
      dangerouslySetInnerHTML={{ __html: sanitizeRichTextHtml(text) }}
    />
  );
}
