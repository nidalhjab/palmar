"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ProductGallery } from "./product-gallery";
import { QuantityStepper } from "./quantity-stepper";
import { Button } from "@/components/ui/button";
import { CheckIcon } from "@/components/ui/icons";
import { useI18n } from "@/providers/i18n-provider";
import { useToast } from "@/providers/toast-provider";
import { useCart } from "@/hooks/use-cart";
import { formatPrice } from "@/lib/money";
import { formatDate } from "@/lib/dates";
import { PriceTag, SaleBadge } from "./price-tag";
import { ClockIcon } from "@/components/ui/icons";
import { pick } from "@/lib/i18n/localized";
import { localePath } from "@/lib/i18n/config";
import { cn } from "@/lib/cn";
import type { ColorDTO, ProductDetailDTO } from "@/types/dto";

export function ProductDetail({ product }: { product: ProductDetailDTO }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const cart = useCart();
  const title = pick(locale, product.title, product.titleAr);
  const description = pick(locale, product.description, product.descriptionAr);

  const colors: ColorDTO[] = product.colors;
  const colorAvailable = (colorId: string) => product.variants.some((v) => v.colorId === colorId && v.available);

  const [colorId, setColorId] = useState<string | null>(() => {
    if (!product.hasColors) return null;
    return colors.find((c) => colorAvailable(c.id))?.id ?? colors[0]?.id ?? null;
  });
  const [sizeId, setSizeId] = useState<string | null>(() => (product.hasSizes && product.sizes.length === 1 ? product.sizes[0].id : null));
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  const variant = useMemo(() => {
    if (product.hasColors && !colorId) return null;
    if (product.hasSizes && !sizeId) return null;
    return product.variants.find((v) => v.colorId === (product.hasColors ? colorId : null) && v.sizeId === (product.hasSizes ? sizeId : null)) ?? null;
  }, [product, colorId, sizeId]);

  const sizeAvailable = (id: string) =>
    product.variants.some((v) => v.sizeId === id && v.available && (!product.hasColors || v.colorId === colorId));
  const sizeExists = (id: string) => product.variants.some((v) => v.sizeId === id && (!product.hasColors || v.colorId === colorId));

  // Images for the selected color (plus shared images); all images when no color is chosen.
  const images = useMemo(() => {
    if (!product.hasColors || !colorId) return product.images;
    const forColor = product.images.filter((i) => i.colorId === colorId);
    const shared = product.images.filter((i) => i.colorId === null);
    return forColor.length ? [...forColor, ...shared] : product.images;
  }, [product, colorId]);

  const inCart = variant ? (cart.lines.find((l) => l.variantId === variant.id)?.quantity ?? 0) : 0;
  const maxAddable = variant ? Math.max(0, variant.maxQuantity - inCart) : 0;
  const selectedColor = colors.find((c) => c.id === colorId) ?? null;
  const selectedSize = product.sizes.find((s) => s.id === sizeId) ?? null;

  const needsSelection = (product.hasColors && !colorId) || (product.hasSizes && !sizeId);
  const selectionPrompt =
    product.hasColors && product.hasSizes && !colorId && !sizeId
      ? t("product.selectColorAndSize")
      : product.hasColors && !colorId
        ? t("product.selectColor")
        : t("product.selectSize");

  const addToCart = () => {
    if (!variant || !variant.available || maxAddable <= 0) return;
    const qty = Math.min(quantity, maxAddable);
    const image = images[0]?.url ?? product.image?.url ?? null;
    cart.add(
      {
        variantId: variant.id,
        productId: product.id,
        slug: product.slug,
        title: product.title,
        titleAr: product.titleAr,
        image,
        colorEn: selectedColor?.nameEn ?? null,
        colorAr: selectedColor?.nameAr ?? null,
        colorHex: selectedColor?.hexCode ?? null,
        size: selectedSize?.name ?? null,
        unitPrice: product.price,
        compareAtPrice: product.compareAtPrice,
        maxQuantity: variant.maxQuantity,
      },
      qty,
    );
    setQuantity(1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 2200);
    toast.success(`${t("product.added")} — ${title}`);
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <ProductGallery images={images} title={title} />
      </div>

      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <Link href={localePath(locale, `/shop/${product.category.slug}`)} className="text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
            {pick(locale, product.category.nameEn, product.category.nameAr)}
          </Link>
          <h1 className="font-display text-3xl leading-tight font-medium tracking-tight text-balance sm:text-4xl">{title}</h1>
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <PriceTag
                price={product.price}
                compareAtPrice={product.compareAtPrice}
                locale={locale}
                size="lg"
                labels={{ salePrice: t("product.salePrice"), regularPrice: t("product.regularPrice") }}
              />
              {product.sale && <SaleBadge percentOff={product.sale.percentOff} label={t("product.percentOff", { percent: product.sale.percentOff })} />}
            </div>
            {product.sale && product.compareAtPrice !== null && (
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="font-medium text-accent">{t("product.youSave", { amount: formatPrice(Math.round((product.compareAtPrice - product.price) * 100) / 100, locale) })}</span>
                {product.sale.endsAt && (
                  <span className="inline-flex items-center gap-1.5 text-muted">
                    <ClockIcon size={15} />
                    {t("product.saleEnds", { date: formatDate(new Date(new Date(product.sale.endsAt).getTime() - 1), locale) })}
                  </span>
                )}
              </p>
            )}
          </div>
        </div>

        {product.hasColors && (
          <fieldset>
            <legend className="mb-3 flex gap-2 text-sm">
              <span className="font-medium">{t("product.color")}</span>
              {selectedColor && <span className="text-muted">{pick(locale, selectedColor.nameEn, selectedColor.nameAr)}</span>}
            </legend>
            <div className="flex flex-wrap gap-3">
              {colors.map((c) => {
                const active = c.id === colorId;
                const available = colorAvailable(c.id);
                const name = pick(locale, c.nameEn, c.nameAr);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={active}
                    aria-label={available ? name : t("product.unavailableColor", { color: name })}
                    title={available ? name : t("product.unavailableColor", { color: name })}
                    onClick={() => {
                      setColorId(c.id);
                      setQuantity(1);
                    }}
                    className={cn("relative rounded-full p-1 ring-1 transition-shadow", active ? "ring-fg" : "ring-transparent hover:ring-border-strong")}
                  >
                    <span className="block size-8 rounded-full border border-black/10 dark:border-white/20" style={{ backgroundColor: c.hexCode }} />
                    {!available && (
                      <span aria-hidden className="absolute inset-1 overflow-hidden rounded-full">
                        <span className="absolute top-1/2 left-1/2 h-px w-[140%] -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-fg/70" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        {product.hasSizes && (
          <fieldset>
            <legend className="mb-3 text-sm font-medium">{t("product.size")}</legend>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((s) => {
                const active = s.id === sizeId;
                const exists = sizeExists(s.id);
                const available = sizeAvailable(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={active}
                    disabled={!exists}
                    onClick={() => {
                      setSizeId(s.id);
                      setQuantity(1);
                    }}
                    className={cn(
                      "h-11 min-w-14 rounded-md border px-4 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-30",
                      active ? "border-fg bg-fg text-bg" : "border-border hover:border-fg",
                      !available && exists && !active && "text-subtle line-through decoration-1",
                    )}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        <div className="flex flex-col gap-4">
          <div className="min-h-5 text-sm" aria-live="polite">
            {needsSelection ? (
              <span className="text-muted">{selectionPrompt}</span>
            ) : !variant || !variant.available ? (
              <span className="font-medium text-danger">{product.hasColors || product.hasSizes ? t("product.variantOutOfStock") : t("product.outOfStock")}</span>
            ) : variant.lowStock ? (
              <span className="inline-flex items-center gap-2 font-medium text-warning">
                <span className="size-1.5 animate-pulse rounded-full bg-current" />
                {t("product.onlyLeft", { count: variant.lowStock })}
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 text-success">
                <span className="size-1.5 rounded-full bg-current" />
                {t("product.inStock")}
              </span>
            )}
          </div>

          <div className="flex gap-3">
            <QuantityStepper
              value={quantity}
              min={1}
              max={Math.max(1, maxAddable)}
              onChange={setQuantity}
              disabled={!variant || !variant.available || maxAddable <= 0}
              labels={{ decrease: t("product.decrease"), increase: t("product.increase"), quantity: t("product.quantity") }}
            />
            <Button size="lg" className="flex-1" onClick={addToCart} disabled={!variant || !variant.available || maxAddable <= 0}>
              {justAdded ? (
                <>
                  <CheckIcon size={18} /> {t("product.added")}
                </>
              ) : needsSelection ? (
                t("product.selectOptions")
              ) : !variant || !variant.available ? (
                t("product.outOfStock")
              ) : (
                t("product.addToCart")
              )}
            </Button>
          </div>
          {variant?.available && maxAddable <= 0 && <p className="text-xs text-muted">{t("product.maxReached")}</p>}
        </div>

        <div className="flex flex-col divide-y divide-border border-y border-border">
          <details open className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
              {t("product.description")}
              <span className="text-muted transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-4 text-sm leading-relaxed whitespace-pre-line text-muted">{description}</p>
          </details>
          <details className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
              {t("product.careTitle")}
              <span className="text-muted transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-4 text-sm leading-relaxed text-muted">{t("product.careBody")}</p>
          </details>
          <details className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
              {t("product.deliveryTitle")}
              <span className="text-muted transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-4 text-sm leading-relaxed text-muted">{t("product.deliveryBody")}</p>
          </details>
        </div>
      </div>
    </div>
  );
}
