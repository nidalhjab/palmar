"use client";

import { cn } from "@/lib/cn";

export function Switch({
  checked,
  onChange,
  label,
  description,
  id,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
  id: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-0.5">
        <label htmlFor={id} className="text-sm font-medium text-fg">
          {label}
        </label>
        {description && <p className="text-xs text-muted">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors disabled:opacity-50",
          checked ? "border-brand bg-brand" : "border-border-strong bg-surface-2",
        )}
      >
        <span
          className={cn(
            "inline-block size-4.5 rounded-full shadow-soft transition-transform duration-200",
            checked ? "translate-x-[1.35rem] bg-brand-fg rtl:-translate-x-[1.35rem]" : "translate-x-0.5 bg-surface rtl:-translate-x-0.5",
          )}
        />
      </button>
    </div>
  );
}
