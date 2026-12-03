/**
 * Uploaded playfield pictures.
 *
 * A player can drop their own image behind the board. The picture is decoded,
 * cropped to the board's aspect ratio, capped in size, and stored as a JPEG data
 * URL so it survives a reload and needs no server. Everything here is pure or
 * DOM-only and knows nothing about React, which keeps the size and format rules
 * unit-testable.
 *
 * Two deliberate limits:
 *
 * - **Never in the save payload.** A picture is up to ~120 KB, and the account
 *   sync merges whole saves and rewrites the row on every reconcile. Shipping
 *   images through it would make every progress push orders of magnitude larger
 *   and would let a remote row replace a device's picture. The custom picture is
 *   local to the device; presets are what sync.
 * - **Never trusted back.** Whatever comes out of storage is re-checked against
 *   the same grammar before it reaches a canvas, so a hand-edited entry cannot
 *   inject a remote URL or a script-bearing `data:` type.
 */

/** The id a custom picture stands behind, so nothing else has to special-case it. */
export const CUSTOM_BACKGROUND_ID = "custom";

/** Which tile the picture takes over. */
export type CustomBackgroundFit = "cover" | "tile";

export type CustomBackground = {
  /** `data:image/jpeg;base64,…`, already re-encoded by `prepareCustomBackground`. */
  dataUrl: string;
  fit: CustomBackgroundFit;
  /** Kept only to explain limits back to the player. */
  width: number;
  height: number;
};

/** Longest side after downscaling. A 4:3 board never needs more than this. */
export const CUSTOM_BACKGROUND_MAX_EDGE = 1280;

/**
 * Ceiling on the encoded string, measured against the save's real headroom.
 *
 * `saveProgress` refuses a progress record longer than `MAX_STORED_CHARS`
 * (100 000). A fully-unlocked account serialises to roughly 2 150 characters, so
 * 80 000 leaves generous slack while still allowing a detailed 1280px photo.
 * The picture has its own budget so this can never push progress over the line;
 * `tests/customBackground.test.mjs` asserts the two fit together.
 */
export const CUSTOM_BACKGROUND_MAX_CHARS = 80_000;

/** Formats a browser will decode from a local file, in preference order. */
const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
] as const;

export const CUSTOM_BACKGROUND_ACCEPT = ACCEPTED_TYPES.join(",");
/** Re-exported under short names for the uploader UI. */
export const ACCEPTED = CUSTOM_BACKGROUND_ACCEPT;
export const MAX_CHARS = CUSTOM_BACKGROUND_MAX_CHARS;

export function isAcceptedImageType(type: string): boolean {
  return (ACCEPTED_TYPES as readonly string[]).includes(type.toLowerCase());
}

/**
 * Only JPEG data URLs are ever produced by this app, so only those are read
 * back. SVG is absent on purpose: it can carry script, and `img-src data:` would
 * happily fetch it.
 */
const DATA_URL = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;

export function isValidCustomBackground(value: unknown): value is CustomBackground {
  if (!value || typeof value !== "object") return false;
  const raw = value as Record<string, unknown>;
  if (typeof raw.dataUrl !== "string") return false;
  if (raw.dataUrl.length > CUSTOM_BACKGROUND_MAX_CHARS) return false;
  if (!DATA_URL.test(raw.dataUrl)) return false;
  if (raw.fit !== "cover" && raw.fit !== "tile") return false;
  if (typeof raw.width !== "number" || !Number.isFinite(raw.width)) return false;
  if (typeof raw.height !== "number" || !Number.isFinite(raw.height)) return false;
  return raw.width > 0 && raw.height > 0;
}

/** Coerces storage into a picture or nothing; never throws. */
export function normalizeCustomBackground(value: unknown): CustomBackground | null {
  return isValidCustomBackground(value)
    ? {
        dataUrl: value.dataUrl,
        fit: value.fit,
        width: Math.round(value.width),
        height: Math.round(value.height),
      }
    : null;
}

/**
 * Fits `source` inside a square of `maxEdge`, preserving aspect ratio, and never
 * upscales — a tiny image should stay crisp rather than blur.
 */
export function fitDimensions(
  width: number,
  height: number,
  maxEdge = CUSTOM_BACKGROUND_MAX_EDGE,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (!longest || longest <= maxEdge) {
    return { width: Math.max(1, width), height: Math.max(1, height) };
  }
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Where the picture lands on a canvas of `canvasW × canvasH`.
 *
 * `cover` fills the board and crops the overflow, centred, which is what a
 * photo wants. `tile` repeats at its natural size, which suits a pattern.
 * Returns null for `tile` so callers take the pattern path.
 */
export function coverRect(
  canvasW: number,
  canvasH: number,
  imageW: number,
  imageH: number,
): { x: number; y: number; width: number; height: number } {
  if (!canvasW || !canvasH || !imageW || !imageH) {
    return { x: 0, y: 0, width: canvasW, height: canvasH };
  }
  const scale = Math.max(canvasW / imageW, canvasH / imageH);
  const width = imageW * scale;
  const height = imageH * scale;
  return {
    x: (canvasW - width) / 2,
    y: (canvasH - height) / 2,
    width,
    height,
  };
}

/**
 * Decodes a file into a data URL, downscaling and re-encoding as JPEG.
 *
 * Re-encoding matters for more than size: it strips EXIF (including GPS) and
 * guarantees the stored type is the one this app wrote, so a renamed `.svg`
 * cannot reach a canvas as markup.
 */
export async function prepareCustomBackground(
  file: File,
  fit: CustomBackgroundFit = "cover",
): Promise<{ ok: true; value: CustomBackground } | { ok: false; reason: "type" | "decode" | "size" }> {
  if (!isAcceptedImageType(file.type)) return { ok: false, reason: "type" };

  const bitmap = await decode(file);
  if (!bitmap) return { ok: false, reason: "decode" };

  const target = fitDimensions(bitmap.width, bitmap.height);
  const surface = document.createElement("canvas");
  surface.width = target.width;
  surface.height = target.height;
  const ctx = surface.getContext("2d");
  if (!ctx) return { ok: false, reason: "decode" };
  // JPEG has no alpha, so a transparent PNG would otherwise turn black.
  ctx.fillStyle = "#0b0e13";
  ctx.fillRect(0, 0, target.width, target.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap.source, 0, 0, target.width, target.height);
  if ("close" in bitmap.source && typeof bitmap.source.close === "function") {
    bitmap.source.close();
  }

  // Step the quality down until the picture fits its budget, so a detailed photo
  // degrades gracefully instead of being rejected outright.
  for (const quality of [0.82, 0.7, 0.58, 0.45, 0.34]) {
    const dataUrl = surface.toDataURL("image/jpeg", quality);
    if (dataUrl.length <= CUSTOM_BACKGROUND_MAX_CHARS) {
      return {
        ok: true,
        value: { dataUrl, fit, width: target.width, height: target.height },
      };
    }
  }
  return { ok: false, reason: "size" };
}

async function decode(
  file: File,
): Promise<{ source: CanvasImageSource; width: number; height: number } | null> {
  // `createImageBitmap` is the fast path and is available in every browser this
  // app supports; the <img> fallback covers older Safari.
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return { source: bitmap, width: bitmap.width, height: bitmap.height };
    } catch {
      /* fall through */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
    if (!image) return null;
    return { source: image, width: image.naturalWidth, height: image.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}
