/** Product covers are stored/displayed 1:1 — non-square uploads are center-cropped. */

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

/** Center-crop to square; downscale to `maxEdge` for upload size. */
export async function cropImageFileToSquare(
  file: File,
  maxEdge = 2048,
): Promise<File> {
  const { width, height } = await readImageDimensions(file);
  const side = Math.min(width, height);
  const sx = Math.floor((width - side) / 2);
  const sy = Math.floor((height - side) / 2);
  const out = Math.min(side, maxEdge);

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("image_load_failed"));
      el.src = url;
    });

    const canvas = document.createElement("canvas");
    canvas.width = out;
    canvas.height = out;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("crop_failed");
    ctx.drawImage(img, sx, sy, side, side, 0, 0, out, out);

    const mime =
      file.type === "image/png" || file.type === "image/webp"
        ? file.type
        : "image/jpeg";
    const base = file.name.replace(/\.[^.]+$/, "") || "product";
    const ext =
      mime === "image/png" ? ".png" : mime === "image/webp" ? ".webp" : ".jpg";
    return canvasToFile(canvas, `${base}${ext}`, mime);
  } finally {
    URL.revokeObjectURL(url);
  }
}