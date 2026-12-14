"use client";

import { MinusIcon, PlusIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

export function QuantityStepper({
  value,
  min = 1,
  max,
  onChange,
  disabled,
  size = "lg",
  labels,
}: {
  value: number;
  min?: number;
  max: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  size?: "sm" | "lg";
  labels: { decrease: string; increase: string; quantity: string };
}) {
  const btn = cn("inline-flex items-center justify-center text-fg transition-colors hover:bg-surface-2 disabled:opacity-30", size === "lg" ? "size-13" : "size-9");
  return (
    <div className={cn("inline-flex items-center rounded-md border border-border bg-surface", disabled && "opacity-50")} role="group" aria-label={labels.quantity}>
      <button type="button" className={btn} onClick={() => onChange(Math.max(min, value - 1))} disabled={disabled || value <= min} aria-label={labels.decrease}>
        <MinusIcon size={16} />
      </button>
      <output aria-live="polite" className={cn("text-center text-sm tabular-nums", size === "lg" ? "w-8" : "w-6")}>
        {value}
      </output>
      <button type="button" className={btn} onClick={() => onChange(Math.min(max, value + 1))} disabled={disabled || value >= max} aria-label={labels.increase}>
        <PlusIcon size={16} />
      </button>
    </div>
  );
}
