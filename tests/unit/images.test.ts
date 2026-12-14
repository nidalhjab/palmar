import { describe, expect, it } from "vitest";
import { validateImage, isAllowedImageUrl, MAX_IMAGE_BYTES } from "@/server/storage";

const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32)]);

describe("image upload validation", () => {
  it("detects the real type from file content", () => {
    expect(validateImage(png, "image/png")).toBe("image/png");
    expect(validateImage(jpeg, "image/jpeg")).toBe("image/jpeg");
  });
  it("rejects files that are not images, even when named like one", () => {
    expect(() => validateImage(Buffer.from("<svg onload=alert(1)>"), "image/png")).toThrow(/Only JPEG/);
    expect(() => validateImage(Buffer.from("MZ executable"), "image/jpeg")).toThrow();
  });
  it("rejects a mismatched declared type, empty and oversized files", () => {
    expect(() => validateImage(png, "image/jpeg")).toThrow(/does not match/);
    expect(() => validateImage(Buffer.alloc(0), "image/png")).toThrow(/empty/);
    expect(() => validateImage(Buffer.concat([png, Buffer.alloc(MAX_IMAGE_BYTES)]), "image/png")).toThrow(/8 MB/);
  });
  it("only accepts images from our storage, brand photography or placeholders", () => {
    expect(isAllowedImageUrl("/placeholders/garment.svg")).toBe(true);
    expect(isAllowedImageUrl("/brand/lookbook/dots-cocoa.jpg")).toBe(true);
    expect(isAllowedImageUrl(`https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/v1/palmar/products/x.png`)).toBe(true);
    expect(isAllowedImageUrl("https://evil.example.com/x.png")).toBe(false);
    expect(isAllowedImageUrl("https://res.cloudinary.com/someone-else/image/upload/x.png")).toBe(false);
  });
});
