/**
 * Palmar's own photography, taken from the brand's public Instagram (@palmar.ps)
 * and bundled under /public/brand. These are lookbook images for the storefront's
 * editorial sections — not product records: prices, stock and sizes only ever
 * come from the catalog in the database.
 */
export type LookbookPrint = {
  slug: string;
  nameEn: string;
  nameAr: string;
  /** Model shot (1122×1402). */
  photo: string;
  /** Flat-lay of the same set (1122×1402). */
  flat: string;
};

const print = (slug: string, nameEn: string, nameAr: string): LookbookPrint => ({
  slug,
  nameEn,
  nameAr,
  photo: `/brand/lookbook/${slug}.jpg`,
  flat: `/brand/lookbook/${slug}-flat.jpg`,
});

/** "The soft edit" — the fleece pajama drop, in the order it was posted. */
export const SOFT_EDIT: LookbookPrint[] = [
  print("dots-cocoa", "Cocoa dots", "نقاط الكاكاو"),
  print("hearts-rose", "Rose hearts", "قلوب وردية"),
  print("leopard", "Leopard", "نمر"),
  print("cherry-cream", "Cherry", "كرز"),
  print("dots-black", "Black dots", "نقاط سوداء"),
  print("snowflake-aqua", "Aqua snowflake", "ندفة ثلج"),
  print("hearts-red", "Red hearts", "قلوب حمراء"),
  print("gingham-grey", "Grey check", "مربعات رمادية"),
  print("dots-grey", "Grey dots", "نقاط رمادية"),
  print("stripe-navy", "Navy stripe", "خطوط كحلية"),
];

/** Fallback collection covers, used until an admin uploads product photos for a category. */
export const BRAND_COVERS: Record<string, { src: string; alt: { en: string; ar: string }; framed?: boolean }> = {
  pajamas: { src: "/brand/lookbook/hearts-rose.jpg", alt: { en: "Rose hearts fleece pajama set", ar: "طقم بيجامة فليس بقلوب وردية" } },
  hoodies: {
    src: "/brand/lookbook/hoodie-navy-duo.jpg",
    alt: { en: "Two people wearing navy PALMAR hoodies", ar: "شخصان يرتديان هوديز بالمار الكحلية" },
    // Only a 360px-wide source exists, so it is shown framed rather than full-bleed.
    framed: true,
  },
};

export const INSTAGRAM_AVATAR = "/brand/instagram-avatar.jpg";
