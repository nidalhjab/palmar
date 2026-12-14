import "server-only";
import { AppError } from "@/lib/errors";
import { createCloudinaryStorage } from "./cloudinary";
import type { ImageStorage } from "./types";

let instance: ImageStorage | null = null;
export function getStorage(): ImageStorage {
  instance ??= createCloudinaryStorage();
  return instance;
}

/** Bundled brand photography (public/brand) and placeholder artwork (public/placeholders) are also accepted image sources. */
export function isAllowedImageUrl(url: string) {
  return url.startsWith("/brand/") || url.startsWith("/placeholders/") || getStorage().owns(url);
}

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const SIGNATURES: { mime: string; test: (b: Buffer) => boolean }[] = [
  { mime: "image/jpeg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: "image/webp", test: (b) => b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP" },
  { mime: "image/avif", test: (b) => b.subarray(4, 8).toString("ascii") === "ftyp" && /avi[fs]/.test(b.subarray(8, 12).toString("ascii")) },
];

/** Validates an uploaded image by size, declared type AND actual content (magic bytes). Returns the detected MIME type. */
export function validateImage(data: Buffer, declaredType: string) {
  if (data.length === 0) throw new AppError("INVALID_IMAGE", "The file is empty", 422);
  if (data.length > MAX_IMAGE_BYTES) throw new AppError("INVALID_IMAGE", "Images must be 8 MB or smaller", 422);
  const detected = SIGNATURES.find((s) => s.test(data));
  if (!detected) throw new AppError("INVALID_IMAGE", "Only JPEG, PNG, WebP or AVIF images are allowed", 422);
  if (declaredType && declaredType !== detected.mime && !(declaredType === "image/jpg" && detected.mime === "image/jpeg")) {
    throw new AppError("INVALID_IMAGE", "File content does not match its type", 422);
  }
  return detected.mime;
}
