import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/adminPalmar", "/api/", "/cart", "/checkout", "/order-confirmation", "/ar/cart", "/ar/checkout", "/ar/order-confirmation"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
