import "server-only";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { AppError } from "@/lib/errors";
import type { ImageStorage, StoredImage } from "./types";

export function createCloudinaryStorage(): ImageStorage {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const folder = process.env.CLOUDINARY_FOLDER || "palmar";

  const configured = Boolean(cloudName && apiKey && apiSecret);
  if (configured) cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });

  const assertConfigured = () => {
    if (!configured) throw new AppError("STORAGE_ERROR", "Image storage is not configured", 503);
  };

  return {
    name: "cloudinary",
    async upload(data, { mimeType }) {
      assertConfigured();
      const result = await new Promise<UploadApiResponse>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: `${folder}/products`,
            resource_type: "image",
            allowed_formats: ["jpg", "jpeg", "png", "webp", "avif"],
            overwrite: false,
            unique_filename: true,
          },
          (error, res) => (error || !res ? reject(error ?? new Error("Empty upload response")) : resolve(res)),
        );
        stream.end(data);
      }).catch((err) => {
        console.error("[storage] cloudinary upload failed", err, mimeType);
        throw new AppError("STORAGE_ERROR", "Image upload failed", 502);
      });
      const stored: StoredImage = { url: result.secure_url, key: result.public_id, width: result.width, height: result.height };
      return stored;
    },
    async remove(key) {
      assertConfigured();
      await cloudinary.uploader.destroy(key, { resource_type: "image", invalidate: true });
    },
    owns(url) {
      return !!cloudName && url.startsWith(`https://res.cloudinary.com/${cloudName}/`);
    },
  };
}
