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

function isSafeHref(value: string): boolean {
  const href = (value || "").trim().toLowerCase();
  if (!href) return false;
  return !href.startsWith("javascript:") && !href.startsWith("data:") && !href.startsWith("vbscript:");
}

export function looksLikeHtml(input: string): boolean {
  return /<[a-z][\s\S]*>/i.test(input || "");
}

export function sanitizeRichTextHtml(input: string): string {
  if (!input) return "";
  if (typeof window === "undefined") {
    return input.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "");
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(input, "text/html");
  const DROP = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "NOSCRIPT", "TEMPLATE"]);

  const walk = (node: Node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      if (DROP.has(el.tagName)) {
        el.parentNode?.removeChild(el);
        return;
      }
      if (!ALLOWED_TAGS.has(el.tagName)) {
        const parent = el.parentNode;
        if (parent) {
          const kids = Array.from(el.childNodes);
          while (el.firstChild) parent.insertBefore(el.firstChild, el);
          parent.removeChild(el);
          kids.forEach(walk);
        }
        return;
      }

      [...el.attributes].forEach((attr) => {
        const name = attr.name.toLowerCase();
        if (name.startsWith("on")) {
          el.removeAttribute(attr.name);
          return;
        }
        if (el.tagName === "A" && name === "href") {
          if (!isSafeHref(attr.value)) el.removeAttribute(attr.name);
          return;
        }
        if (el.tagName === "A" && (name === "target" || name === "rel")) return;
        if (el.tagName !== "A") el.removeAttribute(attr.name);
      });
    }

    Array.from(node.childNodes).forEach(walk);
  };

  Array.from(doc.body.childNodes).forEach(walk);
  return doc.body.innerHTML;
}
