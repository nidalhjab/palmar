"use client";

import Image from "next/image";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type PickerPrint = { slug: string; name: string; photo: string; flat: string };

/**
 * The homepage hero: the brand line on one side and the soft-edit photo on the
 * other, with a row of fabric swatches that swap the photo. A newly picked print
 * opens over the previous one as a circle (only once its image has loaded).
 */
export function PrintPicker({
  prints,
  intro,
  label,
}: {
  prints: PickerPrint[];
  intro: ReactNode;
  label: string;
}) {
  const [active, setActive] = useState(0);
  const [below, setBelow] = useState(0);
  const [loaded, setLoaded] = useState(true);
  const swatches = useRef<(HTMLButtonElement | null)[]>([]);

  const choose = (i: number) => {
    if (i === active) return;
    setBelow(active);
    setActive(i);
    setLoaded(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = document.documentElement.dir === "rtl";
    const next = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (next === undefined && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    let i: number;
    if (e.key === "Home") i = 0;
    else if (e.key === "End") i = prints.length - 1;
    else i = (active + (next ?? 0) + prints.length) % prints.length;
    choose(i);
    swatches.current[i]?.focus();
  };

  const current = prints[active];

  return (
    <div className="grid items-end gap-8 md:grid-cols-[1fr_minmax(0,0.92fr)] md:gap-12 lg:gap-20">
      {/* On phones the photo sits between the intro and the swatches, so a pick is visible right away. */}
      <div className="contents md:flex md:flex-col md:gap-10 md:pb-4">
        <div className="order-1">{intro}</div>

        <div className="reveal order-3 flex flex-col gap-4" style={{ "--delay": "650ms" } as React.CSSProperties}>
          <p id="print-label" className="text-sm text-muted">
            {label}
            <span className="text-fg"> — {current.name}</span>
          </p>
          <div role="radiogroup" aria-labelledby="print-label" onKeyDown={onKeyDown} className="flex flex-wrap gap-2.5">
            {prints.map((p, i) => (
              <button
                key={p.slug}
                ref={(el) => {
                  swatches.current[i] = el;
                }}
                type="button"
                role="radio"
                aria-checked={i === active}
                aria-label={p.name}
                tabIndex={i === active ? 0 : -1}
                onClick={() => choose(i)}
                className={cn(
                  "relative size-11 overflow-hidden rounded-full ring-offset-2 ring-offset-bg transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 sm:size-12",
                  i === active ? "ring-2 ring-fg" : "ring-1 ring-border-strong",
                )}
              >
                {/* Zoomed into the flat-lay so the swatch shows the fabric's print. */}
                <Image src={p.flat} alt="" fill sizes="48px" quality={60} className="origin-[28%_45%] scale-[3.2] object-cover" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <figure className="unmask relative order-2 aspect-[4/5] overflow-hidden rounded-lg bg-surface-2" style={{ "--delay": "150ms" } as React.CSSProperties}>
        <Image
          key={`below-${prints[below].slug}`}
          src={prints[below].photo}
          alt={active === below ? current.name : ""}
          aria-hidden={active !== below}
          fill
          priority={below === 0}
          sizes="(min-width: 768px) 45vw, 100vw"
          className="object-cover"
        />
        {active !== below && (
          <Image
            key={current.slug}
            src={current.photo}
            alt={current.name}
            fill
            sizes="(min-width: 768px) 45vw, 100vw"
            onLoad={() => setLoaded(true)}
            className={cn("object-cover", loaded ? "print-in" : "opacity-0")}
          />
        )}
        <figcaption className="sr-only" aria-live="polite">
          {current.name}
        </figcaption>
      </figure>
    </div>
  );
}
