import { readFileSync, writeFileSync, statSync } from "node:fs";

let src = readFileSync(
  "W:/projects/main/nikovella/frontend/src/app/globals.css",
  "utf8",
);

for (const d of ["@tailwind base;", "@tailwind components;", "@tailwind utilities;"]) {
  src = src.replaceAll(d + "\n", "").replaceAll(d + "\r\n", "");
}

src = src.replace(":root {", ".market-root {");
src = src.replace("  html {", "  .market-root {");
src = src.replace(
  "  html.tg-webapp,\n  html.tg-webapp body {",
  "  .market-root.tg-webapp {",
);
src = src.replace(
  "  html.tg-webapp,\r\n  html.tg-webapp body {",
  "  .market-root.tg-webapp {",
);
src = src.replace(
  '  html[data-tg-color-scheme="dark"] {',
  '  .market-root[data-tg-color-scheme="dark"] {',
);
src = src.replace("  body {", "  .market-root {");

src = src.replaceAll("@layer base {\n", "").replaceAll("@layer base {\r\n", "");
src = src.replaceAll("@layer components {\n", "").replaceAll("@layer components {\r\n", "");

if (src.includes("}\n\n  .section-title")) {
  src = src.replace("}\n\n  .section-title", "\n\n.section-title");
} else if (src.includes("}\r\n\r\n  .section-title")) {
  src = src.replace("}\r\n\r\n  .section-title", "\r\n\r\n.section-title");
}

if (src.includes("}\n\n/* Product rich text")) {
  src = src.replace("}\n\n/* Product rich text", "\n\n/* Product rich text");
} else if (src.includes("}\r\n\r\n/* Product rich text")) {
  src = src.replace("}\r\n\r\n/* Product rich text", "\r\n\r\n/* Product rich text");
}

if (!src.includes("--canvas:")) {
  src = src.replace(
    "--cream: var(--bg-main);",
    "--cream: var(--bg-main);\n  --canvas: var(--bg-main);",
  );
}

const out = "W:/projects/main/storebox/frontend/src/market/styles/shop.css";
writeFileSync(out, src, "utf8");
console.log("written", statSync(out).size);
console.log("has @layer", src.includes("@layer"));
console.log("has bare html", /(?:^|\n)\s*html\s*\{/.test(src));
