import Link from "next/link";
import { cn } from "@/lib/cn";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

function pageList(page: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [...new Set([1, total, page - 1, page, page + 1].filter((p) => p >= 1 && p <= total))].sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  pages.forEach((p, i) => {
    if (i > 0 && p - pages[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

/** Server-rendered, crawlable pagination links. */
export function PaginationLinks({
  page,
  totalPages,
  hrefFor,
  labels,
}: {
  page: number;
  totalPages: number;
  hrefFor: (p: number) => string;
  labels: { previous: string; next: string; nav: string };
}) {
  if (totalPages <= 1) return null;
  const cls = (current?: boolean, disabled?: boolean) =>
    cn(
      "inline-flex h-10 min-w-10 items-center justify-center rounded-md px-2 text-sm transition-colors",
      current ? "bg-fg text-bg" : "text-fg hover:bg-surface-2",
      disabled && "pointer-events-none opacity-30",
    );
  return (
    <nav aria-label={labels.nav} className="flex items-center justify-center gap-1">
      <Link href={hrefFor(Math.max(1, page - 1))} aria-label={labels.previous} aria-disabled={page <= 1} className={cls(false, page <= 1)} scroll>
        <ChevronLeftIcon size={18} />
      </Link>
      {pageList(page, totalPages).map((p, i) =>
        p === "…" ? (
          <span key={`g${i}`} className="px-1 text-muted">
            …
          </span>
        ) : (
          <Link key={p} href={hrefFor(p)} aria-current={p === page ? "page" : undefined} className={cls(p === page)}>
            {p}
          </Link>
        ),
      )}
      <Link href={hrefFor(Math.min(totalPages, page + 1))} aria-label={labels.next} aria-disabled={page >= totalPages} className={cls(false, page >= totalPages)}>
        <ChevronRightIcon size={18} />
      </Link>
    </nav>
  );
}
