/** Product covers are stored/displayed 1:1 — non-square uploads are center-cropped. */

/** Catalog grid / PDP — enough detail without multi‑MB uploads. */
export const PRODUCT_COVER_MAX_EDGE = 1200;

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality?: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
}

function canvasToFile(
  canvas: HTMLCanvasElement,
  fileName: string,
  mime: string,
): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("crop_failed"));
          return;
        }
        resolve(new File([blob], fileName, { type: mime }));
      },
      mime,
      mime === "image/jpeg" ? 0.92 : undefined,
    );
  });
}

export function readImageDimensions(
  file: File,
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image_load_failed"));
    };
    img.src = url;
  });
}

function loadImageFromObjectUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image_load_failed"));
    img.src = url;
  });
}

/** Center-crop to square; downscale to `maxEdge` for upload size (single decode). */
export async function cropImageFileToSquare(
  file: File,
  maxEdge = PRODUCT_COVER_MAX_EDGE,
): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImageFromObjectUrl(url);
    const width = img.naturalWidth;
    const height = img.naturalHeight;
    const side = Math.min(width, height);
    const sx = Math.floor((width - side) / 2);
    const sy = Math.floor((height - side) / 2);
    const out = Math.min(side, maxEdge);

    const canvas = document.createElement("canvas");
    canvas.width = out;
    canvas.height = out;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("crop_failed");
    ctx.drawImage(img, sx, sy, side, side, 0, 0, out, out);

    const base = file.name.replace(/\.[^.]+$/, "") || "product";
    // WebP keeps alpha and is ~10x smaller than a 1200px PNG master.
    const webp = await canvasToBlob(canvas, "image/webp", 0.88);
    if (webp && webp.type === "image/webp") {
      return new File([webp], `${base}.webp`, { type: "image/webp" });
    }
    // Old WebViews can't encode WebP — JPEG on white (no black box for transparent PNGs).
    const flat = document.createElement("canvas");
    flat.width = out;
    flat.height = out;
    const flatCtx = flat.getContext("2d");
    if (!flatCtx) throw new Error("crop_failed");
    flatCtx.fillStyle = "#fff";
    flatCtx.fillRect(0, 0, out, out);
    flatCtx.drawImage(canvas, 0, 0);
    return canvasToFile(flat, `${base}.jpg`, "image/jpeg");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function prepareProductCoverFile(file: File): Promise<File> {
  return cropImageFileToSquare(file, PRODUCT_COVER_MAX_EDGE);
}