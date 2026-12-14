"use client";

import { useEffect, useRef, useState } from "react";
import { ProductImage } from "./product-image";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import { useI18n } from "@/providers/i18n-provider";
import { cn } from "@/lib/cn";
import type { ImageDTO } from "@/types/dto";

export function ProductGallery({ images, title }: { images: ImageDTO[]; title: string }) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const key = images.map((i) => i.id).join(",");

  // New image set (e.g. color changed) → back to the first image.
  const [lastKey, setLastKey] = useState(key);
  if (lastKey !== key) {
    setLastKey(key);
    setIndex(0);
  }
  useEffect(() => {
    trackRef.current?.scrollTo({ left: 0, behavior: "instant" as ScrollBehavior });
  }, [key]);

  const go = (i: number) => {
    const next = (i + images.length) % images.length;
    setIndex(next);
    const track = trackRef.current;
    const slide = track?.children[next] as HTMLElement | undefined;
    if (track && slide) track.scrollTo({ left: slide.offsetLeft - track.offsetLeft, behavior: "smooth" });
  };

  if (images.length === 0) {
    return (
      <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-surface-2">
        <ProductImage src={null} alt={title} sizes="(min-width: 1024px) 50vw, 100vw" priority />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 lg:flex-row-reverse lg:gap-4">
      <div className="relative flex-1">
        <div
          ref={trackRef}
          className="flex snap-x snap-mandatory overflow-x-auto rounded-lg [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onScroll={(e) => {
            const el = e.currentTarget;
            const i = Math.round(Math.abs(el.scrollLeft) / el.clientWidth);
            if (i !== index && i < images.length) setIndex(i);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") go(index + (document.dir === "rtl" ? -1 : 1));
            if (e.key === "ArrowLeft") go(index + (document.dir === "rtl" ? 1 : -1));
          }}
          tabIndex={0}
          role="region"
          aria-roledescription="carousel"
          aria-label={title}
        >
          {images.map((img, i) => (
            <div
              key={img.id}
              className="relative aspect-[4/5] w-full shrink-0 snap-center overflow-hidden bg-surface-2"
              role="group"
              aria-roledescription="slide"
              aria-label={t("product.galleryImage", { index: i + 1, total: images.length })}
            >
              <ProductImage src={img.url} alt={img.alt || title} sizes="(min-width: 1024px) 45vw, 100vw" priority={i === 0} className="animate-fade-in" />
            </div>
          ))}
        </div>
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(index - 1)}
              aria-label={t("product.previousImage")}
              className="absolute start-3 top-1/2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface/85 text-fg shadow-soft backdrop-blur transition hover:bg-surface sm:flex"
            >
              <ChevronLeftIcon />
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              aria-label={t("product.nextImage")}
              className="absolute end-3 top-1/2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface/85 text-fg shadow-soft backdrop-blur transition hover:bg-surface sm:flex"
            >
              <ChevronRightIcon />
            </button>
            <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5 lg:hidden" aria-hidden>
              {images.map((img, i) => (
                <span key={img.id} className={cn("h-1 rounded-full transition-all", i === index ? "w-5 bg-white" : "w-1.5 bg-white/60")} />
              ))}
            </div>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="hidden gap-3 lg:flex lg:w-20 lg:flex-col">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => go(i)}
              aria-label={t("product.galleryImage", { index: i + 1, total: images.length })}
              aria-current={i === index}
              className={cn(
                "relative aspect-[4/5] w-full overflow-hidden rounded-md bg-surface-2 ring-1 transition",
                i === index ? "ring-fg" : "opacity-70 ring-transparent hover:opacity-100",
              )}
            >
              <ProductImage src={img.url} alt="" sizes="80px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
