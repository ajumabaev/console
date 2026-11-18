from pathlib import Path

src = Path(r"W:\projects\main\nikovella\frontend\src\app\globals.css").read_text(
    encoding="utf-8"
)
for d in ("@tailwind base;", "@tailwind components;", "@tailwind utilities;"):
    src = src.replace(d + "\n", "").replace(d + "\r\n", "")

src = src.replace(":root {", ".market-root {", 1)
src = src.replace("  html {", "  .market-root {", 1)
src = src.replace(
    "  html.tg-webapp,\n  html.tg-webapp body {",
    "  .market-root.tg-webapp {",
    1,
)
src = src.replace(
    "  html.tg-webapp,\r\n  html.tg-webapp body {",
    "  .market-root.tg-webapp {",
    1,
)
src = src.replace(
    '  html[data-tg-color-scheme="dark"] {',
    '  .market-root[data-tg-color-scheme="dark"] {',
    1,
)
src = src.replace("  body {", "  .market-root {", 1)

# Drop @layer wrappers entirely — this file is a separate CSS module.
src = src.replace("@layer base {\n", "").replace("@layer base {\r\n", "")
src = src.replace("@layer components {\n", "").replace("@layer components {\r\n", "")

# Remove the two orphan closing braces that previously closed @layer blocks.
# 1) after base block (before .section-title)
needle1 = "}\n\n  .section-title"
if needle1 in src:
    src = src.replace(needle1, "\n\n.section-title", 1)
else:
    needle1b = "}\r\n\r\n  .section-title"
    src = src.replace(needle1b, "\r\n\r\n.section-title", 1)

# 2) after components block (before rich-text comment)
needle2 = "}\n\n/* Product rich text"
if needle2 in src:
    src = src.replace(needle2, "\n\n/* Product rich text", 1)
else:
    needle2b = "}\r\n\r\n/* Product rich text"
    src = src.replace(needle2b, "\r\n\r\n/* Product rich text", 1)

if "--canvas:" not in src:
    src = src.replace(
        "--cream: var(--bg-main);",
        "--cream: var(--bg-main);\n  --canvas: var(--bg-main);",
        1,
    )

# Dedent leftover 2-space indent from former layer bodies for top-level rules
# (tokens block already correct; fix only the orphaned indented rules after tokens)
out = Path(r"W:\projects\main\storebox\frontend\src\market\styles\shop.css")
out.write_text(src, encoding="utf-8")
print("written", out.stat().st_size)
print("has @layer", "@layer" in src)
print("has html {", " html {" in src or "\nhtml {" in src)
