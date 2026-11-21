/**
 * Props for blocking pre-paint boot <script> tags.
 * Cloudflare Rocket Loader stays ON sitewide; only these scripts opt out via
 * data-cfasync="false". Never apply to Next.js /_next/static chunks.
 */
export const CF_BOOT_SCRIPT_PROPS = {
  "data-cfasync": "false",
} as const;
