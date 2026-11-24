const ALLOWED_TAGS = new Set([
  "P",
  "BR",
  "STRONG",
  "B",
  "EM",
  "I",
  "U",
  "UL",
  "OL",
  "LI",
  "BLOCKQUOTE",
  "H2",
  "H3",
  "H4",
  "A",
]);

const ALLOWED_LOWER = new Set([...ALLOWED_TAGS].map((tag) => tag.toLowerCase()));
const VOID_TAGS = new Set(["br"]);
const DROP_TAGS = new Set(["script", "style", "iframe", "object", "embed", "noscript", "template"]);

function isSafeHref(value: string): boolean {
  const href = (value || "").trim().toLowerCase();
  if (!href) return false;
  return !href.startsWith("javascript:") && !href.startsWith("data:") && !href.startsWith("vbscript:");
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function parseAttrs(raw: string): Map<string, string> {
  const attrs = new Map<string, string>();
  const re = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=>`]+)))?/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(raw))) {
    const name = (match[1] || "").toLowerCase();
    if (!name) continue;
    const value = match[2] ?? match[3] ?? match[4] ?? "";
    attrs.set(name, value);
  }
  return attrs;
}

function stripDropTags(html: string): string {
  let out = html;
  for (const tag of DROP_TAGS) {
    out = out.replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?</${tag}>`, "gi"), "");
    out = out.replace(new RegExp(`<${tag}\\b[^>]*/>`, "gi"), "");
    out = out.replace(new RegExp(`<${tag}\\b[^>]*>`, "gi"), "");
  }
  return out;
}

function unwrapDisallowedTags(html: string): string {
  let out = html;
  let prev = "";
  while (out !== prev) {
    prev = out;
    out = out.replace(/<\/?([a-z][a-z0-9]*)\b[^>]*>/gi, (match, tagName: string) => {
      const lower = tagName.toLowerCase();
      if (DROP_TAGS.has(lower)) return "";
      if (ALLOWED_LOWER.has(lower)) return match;
      return "";
    });
  }
  return out;
}

function sanitizeOpeningTags(html: string): string {
  return html.replace(/<([a-z][a-z0-9]*)\b([^>]*)>/gi, (match, tagName: string, rawAttrs: string) => {
    const lower = tagName.toLowerCase();
    if (!ALLOWED_LOWER.has(lower)) return match;

    if (VOID_TAGS.has(lower)) return `<${lower}>`;

    const attrs = parseAttrs(rawAttrs);
    if (lower === "a") {
      const parts: string[] = [];
      const href = attrs.get("href");
      if (href && isSafeHref(href)) {
        parts.push(`href="${escapeAttr(href)}"`);
      }
      const target = attrs.get("target");
      if (target) parts.push(`target="${escapeAttr(target)}"`);
      const rel = attrs.get("rel");
      if (rel) parts.push(`rel="${escapeAttr(rel)}"`);
      return parts.length ? `<a ${parts.join(" ")}>` : "<a>";
    }

    for (const [name] of attrs) {
      if (name.startsWith("on")) return `<${lower}>`;
    }
    return `<${lower}>`;
  });
}

function normalizeClosingTags(html: string): string {
  return html.replace(/<\/([a-z][a-z0-9]*)\b[^>]*>/gi, (_match, tagName: string) => {
    const lower = tagName.toLowerCase();
    if (ALLOWED_LOWER.has(lower) && !VOID_TAGS.has(lower)) return `</${lower}>`;
    return "";
  });
}

export function looksLikeHtml(input: string): boolean {
  return /<[a-z][\s\S]*>/i.test(input || "");
}

/** Plain text for SSR / first paint — must match on server and client (#418). */
export function richTextPlainFallback(input: string): string {
  const text = (input || "").trim();
  if (!text) return "";
  if (!looksLikeHtml(text)) return text;
  return text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Same output on server and client — avoids React #418 on dangerouslySetInnerHTML. */
export function sanitizeRichTextHtml(input: string): string {
  if (!input) return "";
  let html = stripDropTags(input);
  html = unwrapDisallowedTags(html);
  html = sanitizeOpeningTags(html);
  html = normalizeClosingTags(html);
  return html.trim();
}