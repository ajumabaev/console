import type { NextConfig } from "next";

const apiProxyTarget = (
  process.env.API_PROXY_TARGET ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:8000"
).replace(/\/$/, "");

function mediaCdnRemotePatterns(): { protocol: "https"; hostname: string; pathname: string }[] {
  const host = (process.env.NEXT_PUBLIC_MEDIA_CDN_HOST || "").trim();
  if (!host) return [];
  return [{ protocol: "https", hostname: host.replace(/^https?:\/\//, "").split("/")[0], pathname: "/**" }];
}

/** Next 15 blocks cross-origin HMR unless the tunnel host is listed here. */
function devAllowedOrigins(): string[] {
  const hosts = new Set(["127.0.0.1", "localhost"]);
  for (const raw of [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.PUBLIC_ORIGIN,
  ]) {
    const value = (raw || "").trim();
    if (!value) continue;
    try {
      hosts.add(new URL(value).hostname);
    } catch {
      /* ignore bad URL */
    }
  }
  // Quick tunnels rotate subdomains — allow any trycloudflare host in dev.
  hosts.add("*.trycloudflare.com");
  return [...hosts];
}

const nextConfig: NextConfig = {
  output: "standalone",
  allowedDevOrigins: devAllowedOrigins(),
  images: {
    formats: ["image/avif", "image/webp"],
    // Next 15+ only allows listed qualities — PDP Cover uses 90.
    qualities: [60, 75, 85, 90, 92],
    deviceSizes: [640, 750, 828, 1080, 1200, 1440, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 86400,
    // External covers (demo picsum / merchant CDNs) go through /_next/image.
    remotePatterns: [
      { protocol: "https", hostname: "picsum.photos", pathname: "/**" },
      { protocol: "https", hostname: "fastly.picsum.photos", pathname: "/**" },
      { protocol: "https", hostname: "images.unsplash.com", pathname: "/**" },
      { protocol: "https", hostname: "**.amazonaws.com", pathname: "/**" },
      { protocol: "https", hostname: "**.cloudfront.net", pathname: "/**" },
      { protocol: "https", hostname: "**.googleusercontent.com", pathname: "/**" },
      { protocol: "https", hostname: "**.telegram.org", pathname: "/**" },
      { protocol: "http", hostname: "127.0.0.1", pathname: "/**" },
      { protocol: "http", hostname: "localhost", pathname: "/**" },
      ...mediaCdnRemotePatterns(),
    ],
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "@phosphor-icons/react"],
    // Router cache keeps visited/prefetched pages for back-nav and tab switches
    // (client query cache revalidates data in the background).
    staleTimes: {
      dynamic: 600,
      // Store tree is ISR: a prefetched page stays valid for the whole session window.
      static: 600,
    },
  },
  // Avoid packing webpack cache to disk in Docker — SIGKILL on restart
  // was corrupting pack JSON (Unexpected non-whitespace after JSON.parse).
  webpack: (config, { dev }) => {
    if (dev) {
      config.cache = false;
    }
    return config;
  },
  async rewrites() {
    const backendOrigin = apiProxyTarget.replace(/\/api\/?$/, "");
    return [
      {
        source: "/api/:path*",
        destination: `${apiProxyTarget}/api/:path*`,
      },
      {
        source: "/media/:path*",
        destination: `${backendOrigin}/media/:path*`,
      },
    ];
  },
};

export default nextConfig;
