/** Stable browser device id for OTP binding (`X-Storebox-Device`). */

const STORAGE_KEY = "storebox_device_id_v1";

function webCrypto(): Crypto | undefined {
  if (typeof globalThis === "undefined") return undefined;
  const c = globalThis.crypto;
  return c && typeof c === "object" ? c : undefined;
}

function randomId(): string {
  const c = webCrypto();
  if (c?.randomUUID) {
    return c.randomUUID().replace(/-/g, "");
  }
  const bytes = new Uint8Array(16);
  if (c?.getRandomValues) {
    c.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function getStoreboxDeviceId(): string {
  if (typeof window === "undefined") return "";
  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing && /^[A-Za-z0-9_-]{8,128}$/.test(existing)) return existing;
    const next = randomId();
    window.localStorage.setItem(STORAGE_KEY, next);
    return next;
  } catch {
    return randomId();
  }
}

export const STOREBOX_DEVICE_HEADER = "X-Storebox-Device";