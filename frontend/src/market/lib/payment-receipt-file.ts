const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const BLOCKED_EXT = new Set([
  ".apk",
  ".exe",
  ".bat",
  ".cmd",
  ".com",
  ".msi",
  ".scr",
  ".js",
  ".mjs",
  ".html",
  ".htm",
  ".svg",
  ".zip",
  ".rar",
  ".7z",
  ".tar",
  ".gz",
  ".php",
  ".sh",
  ".jar",
  ".dmg",
  ".deb",
  ".rpm",
]);

export const PAYMENT_RECEIPT_ACCEPT =
  "image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf";

const MAX_BYTES = 6 * 1024 * 1024;

function fileExt(name: string): string {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i).toLowerCase() : "";
}

export function isPaymentReceiptImage(file: File): boolean {
  const t = (file.type || "").split(";")[0].trim().toLowerCase();
  if (t.startsWith("image/")) return true;
  const ext = fileExt(file.name);
  return ext === ".jpg" || ext === ".jpeg" || ext === ".png" || ext === ".webp";
}

export function validatePaymentReceiptFile(file: File): boolean {
  const ext = fileExt(file.name);
  if (BLOCKED_EXT.has(ext)) return false;
  const mime = (file.type || "").split(";")[0].trim().toLowerCase();
  if (mime && !ALLOWED_MIME.has(mime)) return false;
  if (!mime) {
    if (ext && ![".jpg", ".jpeg", ".png", ".webp", ".pdf"].includes(ext)) return false;
  }
  if (file.size > MAX_BYTES || file.size < 64) return false;
  return true;
}