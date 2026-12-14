import { AppError } from "@/lib/errors";
import { handle, ok } from "@/server/http";
import { requireAdmin } from "@/server/auth/session";
import { getStorage, MAX_IMAGE_BYTES, validateImage } from "@/server/storage";

/** POST /api/admin/uploads — multipart image upload (field "file"), validated by size, type and content. */
export const POST = handle(async (req) => {
  await requireAdmin(req);
  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > MAX_IMAGE_BYTES + 64 * 1024) throw new AppError("INVALID_IMAGE", "Images must be 8 MB or smaller", 413);
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new AppError("VALIDATION_ERROR", "Expected multipart form data", 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw new AppError("VALIDATION_ERROR", "Missing file", 400);
  const data = Buffer.from(await file.arrayBuffer());
  const mimeType = validateImage(data, file.type);
  const stored = await getStorage().upload(data, { mimeType, filename: file.name });
  return ok({ imageUrl: stored.url, storageKey: stored.key, width: stored.width, height: stored.height }, { status: 201 });
});
