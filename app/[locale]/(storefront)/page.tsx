import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getCategories,
  getCategoryCovers,
  getFeaturedProducts,
} from "@/server/catalog";
import { getT } from "@/lib/i18n/server";
import { isLocale, localePath, type Locale } from "@/lib/i18n/config";
import { pick } from "@/lib/i18n/localized";
import { pageMetadata } from "@/lib/seo";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { BRAND_COVERS, INSTAGRAM_AVATAR, SOFT_EDIT } from "@/lib/brand";
import { buttonClasses } from "@/components/ui/button";
import {
  ArrowRightIcon,
  InstagramIcon,
  LeafIcon,
  NeedleIcon,
  RulerIcon,
  SparkIcon,
} from "@/components/ui/icons";
import { ProductCard } from "@/components/products/product-card";
import { ProductImage } from "@/components/products/product-image";
import { PrintPicker } from "@/components/home/print-picker";
import { EmbroideryStage } from "@/components/home/embroidery-stage";
import { productCardLabels } from "@/server/labels";
import { cn } from "@/lib/cn";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getT(locale);
  return {
    ...pageMetadata({
      locale,
      path: "/",
      title: t("meta.homeTitle"),
      description: t("meta.homeDescription"),
    }),
    title: { absolute: t("meta.homeTitle") },
  };
}

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as React.CSSProperties;

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getT(locale);
  const [featured, categories, covers] = await Promise.all([
    getFeaturedProducts(8),
    getCategories(),
    getCategoryCovers(),
  ]);
  const prints = SOFT_EDIT.map((p) => ({
    slug: p.slug,
    name: pick(locale, p.nameEn, p.nameAr),
    photo: p.photo,
    flat: p.flat,
  }));

  return (
    <>
      {/* ───────── Hero: a shirt being embroidered — the one orchestrated load moment ───────── */}
      <section className="mx-auto max-w-7xl px-4 pt-6 pb-20 sm:px-6 md:pt-10 md:pb-28 lg:px-8">
        <div className="grid items-center gap-10 md:grid-cols-[1fr_minmax(0,0.95fr)] md:gap-12 lg:gap-20">
          <div className="order-1 flex flex-col gap-7">
            <h1 className="font-display text-[clamp(3.75rem,9vw,8.25rem)] leading-[0.88] font-semibold tracking-[-0.045em] text-fg rtl:text-[clamp(3.25rem,8vw,6.5rem)] rtl:leading-[1.3] rtl:tracking-normal">
              <span className="line-mask">
                <span style={delay(250)}>{t("home.heroLine1")}</span>
              </span>
              <span className="line-mask">
                <span style={delay(380)}>{t("home.heroLine2")}</span>
              </span>
            </h1>
            <p
              className="reveal max-w-md text-base leading-relaxed text-muted sm:text-lg"
              style={delay(520)}
            >
              {t("home.heroBody")}
            </p>
            <div className="reveal flex flex-wrap gap-3" style={delay(580)}>
              <Link
                href={localePath(locale, "/shop")}
                className={buttonClasses("primary", "lg")}
              >
                {t("home.shopAll")}
              </Link>
              <Link
                href={localePath(locale, "/shop/hoodies")}
                className={buttonClasses("outline", "lg")}
              >
                {t("home.shopHoodies")}
              </Link>
            </div>
          </div>
          <EmbroideryStage
            alt={t("home.embroideryAlt")}
            caption={t("home.embroideryCaption")}
          />
        </div>
      </section>

      {/* ───────── Collections ───────── */}
      <section
        id="collections"
        className="mx-auto max-w-7xl scroll-mt-24 px-4 pb-20 sm:px-6 md:pb-28 lg:px-8"
      >
        <h2 className="font-display text-4xl font-medium tracking-[-0.03em] text-balance sm:text-5xl">
          {t("home.collectionsTitle")}
        </h2>
        <div className="mt-10 grid gap-5 md:grid-cols-12">
          {categories.map((c, i) => {
            const name = pick(locale, c.nameEn, c.nameAr);
            const dbCover = covers[c.slug];
            const brand = BRAND_COVERS[c.slug];
            const brandAlt = brand
              ? locale === "ar"
                ? brand.alt.ar
                : brand.alt.en
              : name;
            const framed = !dbCover && brand?.framed;
            return (
              <Link
                key={c.id}
                href={localePath(locale, `/shop/${c.slug}`)}
                className={cn(
                  "group relative isolate flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-lg sm:aspect-[5/4] md:aspect-auto md:min-h-[34rem]",
                  i % 2 === 0 ? "md:col-span-7" : "md:col-span-5",
                  framed ? "bg-brand text-brand-fg" : "bg-surface-2 text-white",
                )}
              >
                {framed && brand ? (
                  <div className="absolute inset-x-0 top-0 flex h-[66%] items-center justify-center pt-8">
                    <div className="relative h-full w-[min(62%,15rem)] overflow-hidden rounded-md shadow-lift transition-transform duration-700 ease-[cubic-bezier(0.2,0.7,0.2,1)] group-hover:-translate-y-1.5 group-hover:-rotate-1">
                      <Image
                        src={brand.src}
                        alt={brandAlt}
                        fill
                        sizes="240px"
                        className="object-cover"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <ProductImage
                      src={dbCover?.url ?? brand?.src}
                      alt={dbCover?.alt || brandAlt}
                      sizes="(min-width: 768px) 58vw, 100vw"
                      className="-z-10 transition-transform duration-[1200ms] ease-[cubic-bezier(0.2,0.7,0.2,1)] group-hover:scale-[1.035]"
                    />
                    <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#141a33]/75 via-[#141a33]/10 to-transparent" />
                  </>
                )}
                <div className="flex items-end justify-between gap-6 p-6 sm:p-8">
                  <div className="flex flex-col gap-2">
                    <h3 className="font-display text-4xl font-medium tracking-[-0.03em] sm:text-5xl">
                      {name}
                    </h3>
                    <p className="max-w-xs text-sm leading-relaxed opacity-80">
                      {pick(locale, c.descriptionEn, c.descriptionAr)}
                    </p>
                  </div>
                  <span
                    aria-hidden
                    className="inline-flex size-12 shrink-0 items-center justify-center rounded-full border border-current/40 transition-[background-color,border-color] duration-300 group-hover:border-transparent group-hover:bg-white/20"
                  >
                    <ArrowRightIcon
                      size={18}
                      className="flip-rtl transition-transform duration-300 group-hover:translate-x-0.5"
                    />
                  </span>
                  <span className="sr-only">{t("home.shopCollection")}</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ───────── Pajama prints: pick a swatch, see it worn ───────── */}
      <section
        id="prints"
        className="mx-auto max-w-7xl scroll-mt-24 px-4 pb-20 sm:px-6 md:pb-28 lg:px-8"
      >
        <PrintPicker
          prints={prints}
          label={t("home.printLabel")}
          intro={
            <div className="flex flex-col gap-5">
              <h2 className="font-display text-5xl leading-[0.95] font-medium tracking-[-0.035em] text-balance sm:text-6xl">
                {t("home.printsTitle")}
              </h2>
              <p className="max-w-sm leading-relaxed text-muted">
                {t("home.printsBody")}
              </p>
              <Link
                href={localePath(locale, "/shop/pajamas")}
                className={buttonClasses("outline", "lg", "self-start")}
              >
                {t("home.shopPajamas")}
              </Link>
            </div>
          }
        />
      </section>

      {/* ───────── Lookbook: the soft edit ───────── */}
      <section className="bg-surface py-20 md:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="flex max-w-xl flex-col gap-3">
              <h2 className="font-display text-5xl font-medium tracking-[-0.035em] sm:text-6xl">
                {t("home.lookbookTitle")}
              </h2>
              <p className="leading-relaxed text-muted">
                {t("home.lookbookBody")}
              </p>
            </div>
            <Link
              href={localePath(locale, "/shop/pajamas")}
              className={buttonClasses(
                "outline",
                "md",
                "self-start md:self-auto",
              )}
            >
              {t("home.lookbookCta")}
            </Link>
          </div>

          <ul className="mt-12 grid grid-flow-dense grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
            {SOFT_EDIT.map((p, i) => {
              const name = pick(locale, p.nameEn, p.nameAr);
              const big = i === 0 || i === 7;
              const sizes = big
                ? "(min-width: 768px) 40vw, 50vw"
                : "(min-width: 768px) 25vw, 50vw";
              return (
                <li key={p.slug} className={cn(big && "col-span-2 row-span-2")}>
                  <Link
                    href={localePath(locale, "/shop/pajamas")}
                    className="group scroll-unmask relative block aspect-[4/5] h-full w-full overflow-hidden rounded-md bg-surface-2"
                  >
                    <Image
                      src={p.photo}
                      alt={name}
                      fill
                      sizes={sizes}
                      className="object-cover transition-opacity duration-500 ease-out group-hover:opacity-0 group-focus-visible:opacity-0"
                    />
                    <Image
                      src={p.flat}
                      alt=""
                      fill
                      sizes={sizes}
                      className="scale-[1.04] object-cover opacity-0 transition-[opacity,transform] duration-500 ease-out group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
                    />
                    <span className="absolute end-3 top-3 rounded-full bg-surface/90 px-3 py-1 text-xs font-medium text-fg backdrop-blur">
                      {name}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ───────── Featured (live catalog; hidden until products exist) ───────── */}
      {featured.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 md:py-28 lg:px-8">
          <div className="flex items-end justify-between gap-6">
            <h2 className="font-display text-4xl font-medium tracking-[-0.03em] sm:text-5xl">
              {t("home.featuredTitle")}
            </h2>
            <Link
              href={localePath(locale, "/shop")}
              className="hidden text-sm font-medium underline-offset-4 hover:underline sm:inline-flex"
            >
              {t("common.viewAll")}
            </Link>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
            {featured.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                locale={locale}
                labels={productCardLabels(t)}
              />
            ))}
          </div>
        </section>
      )}

      {/* ───────── Brand story ───────── */}
      <section className={cn(featured.length > 0 && "border-t border-border")}>
        <div className="mx-auto grid max-w-7xl gap-14 px-4 py-20 sm:px-6 md:grid-cols-[1fr_1.2fr] md:py-28 lg:px-8">
          <div className="flex flex-col gap-5">
            <h2 className="font-display text-4xl leading-[1.02] font-medium tracking-[-0.03em] text-balance sm:text-6xl">
              {t("home.storyTitle")}
            </h2>
            <p className="max-w-md leading-relaxed text-muted">
              {t("home.storyBody")}
            </p>
          </div>
          <dl className="grid gap-x-10 gap-y-10 sm:grid-cols-2">
            {[
              {
                icon: <SparkIcon />,
                title: t("home.pillarQuality"),
                body: t("home.pillarQualityBody"),
              },
              {
                icon: <LeafIcon />,
                title: t("home.pillarComfort"),
                body: t("home.pillarComfortBody"),
              },
              {
                icon: <RulerIcon />,
                title: t("home.pillarDetail"),
                body: t("home.pillarDetailBody"),
              },
              {
                icon: <NeedleIcon />,
                title: t("home.pillarEmbroidery"),
                body: t("home.pillarEmbroideryBody"),
              },
            ].map((p) => (
              <div key={p.title} className="flex flex-col gap-3">
                <span className="inline-flex size-11 items-center justify-center rounded-full bg-brand-soft text-brand">
                  {p.icon}
                </span>
                <dt className="font-display text-xl font-medium tracking-[-0.01em]">
                  {p.title}
                </dt>
                <dd className="text-sm leading-relaxed text-muted">{p.body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ───────── Instagram ───────── */}
      <InstagramBand
        locale={locale}
        title={t("home.instagramTitle")}
        body={t("home.instagramBody")}
      />
    </>
  );
}

function InstagramBand({
  locale,
  title,
  body,
}: {
  locale: Locale;
  title: string;
  body: string;
}) {
  const strip = SOFT_EDIT.slice(0, 4);
  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="grid items-center gap-10 overflow-hidden rounded-lg bg-brand p-8 text-brand-fg sm:p-12 lg:grid-cols-[1fr_auto]">
        <div className="flex items-center gap-5">
          <Image
            src={INSTAGRAM_AVATAR}
            alt=""
            width={72}
            height={72}
            className="size-16 shrink-0 rounded-full ring-2 ring-brand-fg/25 sm:size-18"
          />
          <div className="flex flex-col gap-1.5">
            <h2 className="font-display text-3xl font-medium tracking-[-0.02em]">
              {title}
            </h2>
            <p className="max-w-md text-sm opacity-80">{body}</p>
          </div>
        </div>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex -space-x-3 rtl:space-x-reverse" aria-hidden>
            {strip.map((p, i) => (
              <div
                key={p.slug}
                className="relative size-14 overflow-hidden rounded-full ring-2 ring-brand"
                style={{ zIndex: strip.length - i }}
              >
                <Image
                  src={p.flat}
                  alt=""
                  fill
                  sizes="56px"
                  className="origin-[28%_45%] scale-[2.6] object-cover"
                />
              </div>
            ))}
          </div>
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 items-center gap-2.5 rounded-full bg-brand-fg px-6 text-sm font-medium text-brand transition-transform duration-200 hover:-translate-y-0.5"
          >
            <InstagramIcon size={18} />
            <span dir="ltr" lang={locale === "ar" ? "en" : undefined}>
              {INSTAGRAM_HANDLE}
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}
