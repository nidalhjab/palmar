/**
 * OPTIONAL demo catalog — sample products for trying the store locally before real products exist.
 *
 * Every demo product is clearly marked: its slug starts with "demo-", its title starts with "Demo",
 * and its images are neutral placeholder illustrations (public/placeholders), not Palmar photography.
 *
 *   npm run db:seed:demo            # create the demo products (skips ones that already exist)
 *   npm run db:seed:demo -- --remove  # delete them again
 *
 * Requires the base seed (npm run db:seed). Runs through the same product service the admin panel uses,
 * so the same validation, SKU generation and variant rules apply.
 */
import "dotenv/config";
import { db } from "@/server/db";
import { createProduct } from "@/server/services/product.service";
import { productInputSchema } from "@/schemas/product";

const PLACEHOLDER_TONES: Record<string, string> = {
  Black: "/placeholders/demo-black.svg",
  Beige: "/placeholders/demo-beige.svg",
  Navy: "/placeholders/demo-navy.svg",
  Grey: "/placeholders/demo-grey.svg",
  Pink: "/placeholders/demo-pink.svg",
  "Sky Blue": "/placeholders/demo-sky.svg",
};

type Demo = {
  slug: string;
  title: string;
  titleAr: string;
  description: string;
  descriptionAr: string;
  category: "hoodies" | "pajamas";
  price: number;
  featured: boolean;
  colors: string[];
  sizes: string[];
  /** Stock per variant, keyed "Color|Size" ("-" for a missing dimension); default 8. */
  stock?: Record<string, number>;
};

const DEMOS: Demo[] = [
  {
    slug: "demo-classic-hoodie",
    title: "Demo Classic Hoodie",
    titleAr: "هودي كلاسيك (تجريبي)",
    description: "Sample product for testing the store. Heavyweight fleece hoodie with a relaxed unisex fit.",
    descriptionAr: "منتج تجريبي لاختبار المتجر. هودي من الصوف الثقيل بقصة مريحة للجنسين.",
    category: "hoodies",
    price: 180,
    featured: true,
    colors: ["Black", "Beige", "Navy"],
    sizes: ["S", "M", "L", "XL"],
    stock: { "Black|M": 2, "Black|XL": 0, "Beige|S": 1, "Navy|L": 0 },
  },
  {
    slug: "demo-everyday-hoodie",
    title: "Demo Everyday Hoodie",
    titleAr: "هودي يومي (تجريبي)",
    description: "Sample product for testing the store. Midweight hoodie for daily wear.",
    descriptionAr: "منتج تجريبي لاختبار المتجر. هودي متوسط السماكة للاستخدام اليومي.",
    category: "hoodies",
    price: 150,
    featured: false,
    colors: ["Grey", "Black"],
    sizes: ["M", "L"],
  },
  {
    slug: "demo-satin-pajama-set",
    title: "Demo Satin Pajama Set",
    titleAr: "طقم بيجاما ساتان (تجريبي)",
    description: "Sample product for testing the store. Two-piece satin set with a soft drape.",
    descriptionAr: "منتج تجريبي لاختبار المتجر. طقم ساتان من قطعتين بملمس ناعم.",
    category: "pajamas",
    price: 160,
    featured: true,
    colors: ["Pink", "Sky Blue"],
    sizes: ["S", "M", "L"],
    stock: { "Sky Blue|S": 0 },
  },
  {
    slug: "demo-cotton-pajama-set",
    title: "Demo Cotton Pajama Set",
    titleAr: "طقم بيجاما قطن (تجريبي)",
    description: "Sample product for testing the store. Breathable cotton set — sizes only, one color.",
    descriptionAr: "منتج تجريبي لاختبار المتجر. طقم قطني مريح — مقاسات فقط بلون واحد.",
    category: "pajamas",
    price: 140,
    featured: false,
    colors: [],
    sizes: ["S", "M", "L", "XL"],
  },
  {
    slug: "demo-lounge-robe",
    title: "Demo Lounge Robe",
    titleAr: "روب منزلي (تجريبي)",
    description: "Sample product for testing the store. One-size robe without color or size options.",
    descriptionAr: "منتج تجريبي لاختبار المتجر. روب بمقاس واحد بدون خيارات لون أو مقاس.",
    category: "pajamas",
    price: 120,
    featured: false,
    colors: [],
    sizes: [],
    stock: { "-|-": 5 },
  },
];

async function remove() {
  const result = await db.product.deleteMany({ where: { slug: { startsWith: "demo-" } } });
  console.log(`Removed ${result.count} demo product(s). Past orders keep their item snapshots.`);
}

async function create() {
  const [categories, colors, sizes] = await Promise.all([db.category.findMany(), db.color.findMany(), db.size.findMany()]);
  if (categories.length === 0) throw new Error("Run the base seed first: npm run db:seed");
  const colorId = (name: string) => colors.find((c) => c.nameEn === name)?.id ?? fail(`color ${name}`);
  const sizeId = (name: string) => sizes.find((s) => s.name === name)?.id ?? fail(`size ${name}`);

  for (const demo of DEMOS) {
    if (await db.product.findUnique({ where: { slug: demo.slug } })) {
      console.log(`skip ${demo.slug} (exists)`);
      continue;
    }
    const colorList = demo.colors.length ? demo.colors : [null];
    const sizeList = demo.sizes.length ? demo.sizes : [null];
    const variants = colorList.flatMap((c) =>
      sizeList.map((s) => ({
        colorId: c ? colorId(c) : null,
        sizeId: s ? sizeId(s) : null,
        stockQuantity: demo.stock?.[`${c ?? "-"}|${s ?? "-"}`] ?? 8,
      })),
    );
    const images = demo.colors.length
      ? demo.colors.map((c, i) => ({ imageUrl: PLACEHOLDER_TONES[c] ?? "/placeholders/garment.svg", colorId: colorId(c), isDefault: i === 0, altText: `${demo.title} — ${c} (placeholder)` }))
      : [{ imageUrl: "/placeholders/garment.svg", colorId: null, isDefault: true, altText: `${demo.title} (placeholder)` }];

    const input = productInputSchema.parse({
      title: demo.title,
      titleAr: demo.titleAr,
      slug: demo.slug,
      description: demo.description,
      descriptionAr: demo.descriptionAr,
      categoryId: categories.find((c) => c.slug === demo.category)!.id,
      price: demo.price,
      isPublished: true,
      isFeatured: demo.featured,
      hasColors: demo.colors.length > 0,
      hasSizes: demo.sizes.length > 0,
      variants,
      images,
    });
    await createProduct(input);
    console.log(`created ${demo.slug}`);
  }
}

function fail(what: string): never {
  throw new Error(`Missing ${what} — run npm run db:seed first`);
}

(process.argv.includes("--remove") ? remove() : create())
  .then(() => db.$disconnect())
  .catch(async (err) => {
    console.error(err);
    await db.$disconnect();
    process.exit(1);
  });
