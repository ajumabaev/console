import { uploadProductMedia } from "@/lib/api-queries";

export type ProductCoverImage = {
  id: string;
  url: string;
  file?: File;
  /** Set after background upload, or `"existing"` for server cover unchanged. */
  mediaId?: string;
  uploadStatus?: "uploading" | "ready" | "error";
};

export function enqueueProductCoverUpload(
  imageId: string,
  file: File,
  inflight: Map<string, Promise<string>>,
  onUpdate: (imageId: string, patch: Partial<ProductCoverImage>) => void,
): void {
  if (inflight.has(imageId)) return;
  onUpdate(imageId, { uploadStatus: "uploading" });
  const task = uploadProductMedia(file)
    .then((media) => {
      onUpdate(imageId, {
        mediaId: media.id,
        uploadStatus: "ready",
        file: undefined,
      });
      return media.id;
    })
    .catch(() => {
      onUpdate(imageId, { uploadStatus: "error" });
      throw new Error("cover_upload_failed");
    })
    .finally(() => {
      inflight.delete(imageId);
    });
  inflight.set(imageId, task);
}

/** Resolve cover `media_id` for API — awaits background upload if still running. */
export async function resolveCoverMediaId(
  cover: ProductCoverImage | undefined,
  inflight: Map<string, Promise<string>>,
): Promise<string | undefined> {
  if (!cover) return undefined;
  if (cover.mediaId === "existing") return undefined;
  if (cover.mediaId) return cover.mediaId;
  const pending = inflight.get(cover.id);
  if (pending) {
    try {
      return await pending;
    } catch {
      return undefined;
    }
  }
  if (cover.file) {
    const media = await uploadProductMedia(cover.file);
    return media.id;
  }
  return undefined;
}

export function isCoverUploading(
  images: ProductCoverImage[],
  inflight: Map<string, Promise<string>>,
): boolean {
  const cover = images[0];
  if (!cover) return false;
  if (cover.uploadStatus === "uploading") return true;
  return inflight.has(cover.id);
}