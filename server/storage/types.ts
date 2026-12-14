export type StoredImage = { url: string; key: string; width: number; height: number };

/** Provider-agnostic image storage. Swap implementations in `server/storage/index.ts`. */
export interface ImageStorage {
  readonly name: string;
  upload(data: Buffer, opts: { mimeType: string; filename?: string }): Promise<StoredImage>;
  remove(key: string): Promise<void>;
  /** True when a URL was produced by this provider (used to reject arbitrary external image URLs). */
  owns(url: string): boolean;
}
