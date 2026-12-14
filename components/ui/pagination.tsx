"use client";

import { cn } from "@/lib/cn";
import { useI18n } from "@/providers/i18n-provider";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

function pageList(page: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, page - 1, page, page + 1].filter((p) => p >= 1 && p <= total));
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

/** Pagination controls. Pass `hrefFor` for link-based (shareable URL) paging, or `onChange` for in-place paging. */
export function Pagination({
  page,
  totalPages,
  onChange,
  hrefFor,
  className,
}: {
  page: number;
  totalPages: number;
  onChange?: (p: number) => void;
  hrefFor?: (p: number) => string;
  className?: string;
}) {
  const { t } = useI18n();
  if (totalPages <= 1) return null;
  const item = "inline-flex h-9 min-w-9 items-center justify-center rounded-md px-2 text-sm transition-colors";
  const render = (p: number, label: React.ReactNode, opts: { current?: boolean; disabled?: boolean; aria?: string } = {}) => {
    const cls = cn(item, opts.current ? "bg-brand text-brand-fg" : "text-fg hover:bg-surface-2", opts.disabled && "pointer-events-none opacity-40");
    if (hrefFor && !opts.disabled)
      return (
        <a key={`${p}-${opts.aria ?? ""}`} href={hrefFor(p)} className={cls} aria-current={opts.current ? "page" : undefined} aria-label={opts.aria}>
          {label}
        </a>
      );
    return (
      <button key={`${p}-${opts.aria ?? ""}`} type="button" onClick={() => onChange?.(p)} disabled={opts.disabled} className={cls} aria-current={opts.current ? "page" : undefined} aria-label={opts.aria}>
        {label}
      </button>
    );
  };
  return (
    <nav aria-label={t("common.pageOf", { page, total: totalPages })} className={cn("flex items-center justify-center gap-1", className)}>
      {render(page - 1, <ChevronLeftIcon size={16} />, { disabled: page <= 1, aria: t("common.previous") })}
      {pageList(page, totalPages).map((p, i) =>
        p === "…" ? (
          <span key={`gap-${i}`} className="px-1 text-muted">
            …
          </span>
        ) : (
          render(p, p, { current: p === page })
        ),
      )}
      {render(page + 1, <ChevronRightIcon size={16} />, { disabled: page >= totalPages, aria: t("common.next") })}
    </nav>
  );
}
