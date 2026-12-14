/**
 * Base seed — idempotent. Creates categories, standard colors and sizes, and the initial administrator.
 * The administrator is only created if missing, and must change the password on first login.
 * Run: npm run db:seed
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { hash } from "@node-rs/argon2";
import { PrismaClient } from "../generated/prisma/client";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL! }) });

const categories = [
  {
    slug: "hoodies",
    nameEn: "Unisex Hoodies",
    nameAr: "هوديز للجنسين",
    descriptionEn: "Heavyweight, embroidered hoodies cut for everyone.",
    descriptionAr: "هوديز مطرزة بقماش ثقيل، بقصة تناسب الجميع.",
    sortOrder: 1,
  },
  {
    slug: "pajamas",
    nameEn: "Women's Pajamas",
    nameAr: "بيجامات نسائية",
    descriptionEn: "Soft, refined sleepwear made for slow evenings.",
    descriptionAr: "ملابس نوم ناعمة وأنيقة لأمسيات هادئة.",
    sortOrder: 2,
  },
];

const colors = [
  { nameEn: "Black", nameAr: "أسود", hexCode: "#111111" },
  { nameEn: "White", nameAr: "أبيض", hexCode: "#F5F3EE" },
  { nameEn: "Beige", nameAr: "بيج", hexCode: "#D9C7A7" },
  { nameEn: "Grey", nameAr: "رمادي", hexCode: "#8C8C8C" },
  { nameEn: "Navy", nameAr: "كحلي", hexCode: "#1F2A44" },
  { nameEn: "Olive", nameAr: "زيتي", hexCode: "#5B5B3A" },
  { nameEn: "Brown", nameAr: "بني", hexCode: "#6B4A35" },
  { nameEn: "Pink", nameAr: "وردي", hexCode: "#E8B9C0" },
  { nameEn: "Sky Blue", nameAr: "أزرق سماوي", hexCode: "#A9C6DE" },
  { nameEn: "Burgundy", nameAr: "خمري", hexCode: "#6D1F2E" },
];

const sizes = ["XS", "S", "M", "L", "XL", "XXL"];

async function main() {
  for (const c of categories) {
    await prisma.category.upsert({ where: { slug: c.slug }, update: {}, create: c });
  }
  for (const c of colors) {
    await prisma.color.upsert({ where: { nameEn: c.nameEn }, update: {}, create: c });
  }
  for (const [i, name] of sizes.entries()) {
    await prisma.size.upsert({ where: { name }, update: {}, create: { name, sortOrder: (i + 1) * 10 } });
  }

  const username = (process.env.ADMIN_SEED_USERNAME || "admin").toLowerCase();
  const password = process.env.ADMIN_SEED_PASSWORD;
  if (!password) throw new Error("ADMIN_SEED_PASSWORD is not set");
  const existing = await prisma.admin.findUnique({ where: { username } });
  if (existing) {
    console.log(`Admin "${username}" already exists — left unchanged.`);
  } else {
    await prisma.admin.create({
      data: { username, passwordHash: await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 }), mustChangePassword: true },
    });
    console.log(`Admin "${username}" created. The password must be changed on first login.`);
  }
  console.log("Seed complete: categories, colors, sizes.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
