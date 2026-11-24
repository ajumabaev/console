"use client";

import { useLayoutEffect, useState } from "react";

import { cn } from "@/market/lib/cn";
import {
  looksLikeHtml,
  richTextPlainFallback,
  sanitizeRichTextHtml,
} from "@/market/lib/rich-text";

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
  const isHtml = looksLikeHtml(text);
  const [htmlReady, setHtmlReady] = useState(false);

  useLayoutEffect(() => {
    if (!isHtml) return;
    setHtmlReady(true);
  }, [isHtml]);

  if (!text) return null;

  if (!isHtml || !htmlReady) {
    return (
      <Comp className={cn(className, "whitespace-pre-line")}>
        {richTextPlainFallback(text)}
      </Comp>
    );
  }

  return (
    <Comp
      className={cn("rich-text-content", className)}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: sanitizeRichTextHtml(text) }}
    />
  );
}