import fs from "node:fs";
import path from "node:path";

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    let st;
    try {
      st = fs.statSync(full);
    } catch {
      continue;
    }
    if (st.isDirectory()) walk(full, out);
    else if (name.endsWith(".json")) out.push(full);
  }
  return out;
}

const root = process.argv[2] || "/app/.next";
const files = walk(root);
let bad = 0;
for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  try {
    JSON.parse(text);
  } catch (err) {
    bad += 1;
    const msg = err instanceof Error ? err.message : String(err);
    console.log("BAD", file, msg);
    console.log("around874", JSON.stringify(text.slice(850, 920)));
  }
}
console.log(`checked=${files.length} bad=${bad}`);
process.exit(bad > 0 ? 1 : 0);
