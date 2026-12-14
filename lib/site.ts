export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
export const INSTAGRAM_URL = "https://www.instagram.com/palmar.ps/";
export const INSTAGRAM_HANDLE = "@palmar.ps";

export function absoluteUrl(path: string) {
  if (path.startsWith("http")) return path;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
