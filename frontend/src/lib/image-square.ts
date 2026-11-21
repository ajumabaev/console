/** Product covers must be 1:1 — market catalog + PDP use aspect-square. */
const SQUARE_TOLERANCE = 0.02;

export function isSquareRatio(width: number, height: number, tolerance = SQUARE_TOLERANCE): boolean {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return false;
  }
  const longest = Math.max(width, height);
  return Math.abs(width - height) / longest <= tolerance;
}

export function readImageDimensions(file: File): Promise<{ width: number; height: number }> {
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

export async function assertSquareImageFile(file: File): Promise<boolean> {
  try {
    const { width, height } = await readImageDimensions(file);
    return isSquareRatio(width, height);
  } catch {
    return false;
  }
}
