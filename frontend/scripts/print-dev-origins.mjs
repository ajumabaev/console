const hosts = new Set(["127.0.0.1", "localhost"]);
for (const raw of [process.env.NEXT_PUBLIC_SITE_URL, process.env.PUBLIC_ORIGIN]) {
  const value = (raw || "").trim();
  if (!value) continue;
  try {
    hosts.add(new URL(value).hostname);
  } catch {
    /* ignore */
  }
}
hosts.add("*.trycloudflare.com");
console.log("NEXT_PUBLIC_SITE_URL=", process.env.NEXT_PUBLIC_SITE_URL || "");
console.log("PUBLIC_ORIGIN=", process.env.PUBLIC_ORIGIN || "");
console.log("allowed=", [...hosts].join(","));
