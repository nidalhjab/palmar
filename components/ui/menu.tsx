"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Small dropdown menu (button + popover list) with outside-click and Escape handling. */
export function Menu({
  label,
  trigger,
  items,
  align = "end",
}: {
  label: string;
  trigger: ReactNode;
  items: { key: string; label: ReactNode; icon?: ReactNode; active?: boolean; onSelect: () => void }[];
  align?: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex size-10 items-center justify-center rounded-md text-fg transition-colors hover:bg-surface-2"
      >
        {trigger}
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          className={cn(
            "absolute top-full z-50 mt-2 min-w-40 animate-scale-in overflow-hidden rounded-md border border-border bg-surface p-1 shadow-lift",
            align === "end" ? "end-0" : "start-0",
          )}
        >
          {items.map((it) => (
            <button
              key={it.key}
              role="menuitemradio"
              aria-checked={it.active}
              onClick={() => {
                it.onSelect();
                setOpen(false);
              }}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-sm px-3 py-2 text-start text-sm transition-colors hover:bg-surface-2",
                it.active ? "font-medium text-fg" : "text-muted",
              )}
            >
              {it.icon}
              <span className="flex-1">{it.label}</span>
              {it.active && <span aria-hidden className="size-1.5 rounded-full bg-fg" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
