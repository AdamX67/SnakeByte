/** Small, same-origin player avatars suitable for local save and cloud sync. */
import { normalizeAvatarDataUrl, PROFILE_AVATAR_MAX_CHARS } from "./progress";

export const MAX_AVATAR_UPLOAD_BYTES = 8 * 1024 * 1024;
export const MAX_AVATAR_SIDE = 128;

/** Decode, square-crop and compress an uploaded photo to a compact JPEG data URL. */
export async function encodeAvatar(file: File): Promise<string> {
  if (!/^image\/(?:jpeg|png|webp)$/.test(file.type))
    throw new Error("Choose a JPEG, PNG, or WebP image.");
  if (file.size <= 0 || file.size > MAX_AVATAR_UPLOAD_BYTES)
    throw new Error("Avatar images must be smaller than 8 MB.");

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("That image could not be opened.");
  }
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    if (!side) throw new Error("That image has no readable picture data.");
    const canvas = document.createElement("canvas");
    canvas.width = MAX_AVATAR_SIDE;
    canvas.height = MAX_AVATAR_SIDE;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Image editing is unavailable in this browser.");
    const sx = (bitmap.width - side) / 2;
    const sy = (bitmap.height - side) / 2;
    context.drawImage(bitmap, sx, sy, side, side, 0, 0, MAX_AVATAR_SIDE, MAX_AVATAR_SIDE);

    for (const quality of [0.82, 0.7, 0.58, 0.46, 0.34]) {
      const encoded = canvas.toDataURL("image/jpeg", quality);
      if (normalizeAvatarDataUrl(encoded) && encoded.length <= PROFILE_AVATAR_MAX_CHARS)
        return encoded;
    }
    throw new Error("That image could not be compressed small enough.");
  } finally {
    bitmap.close();
  }
}
