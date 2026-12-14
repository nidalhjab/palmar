"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Card container used across the admin. */
export function Panel({ title, actions, children, className, padded = true }: { title?: string; actions?: ReactNode; children: ReactNode; className?: string; padded?: boolean }) {
  return (
    <section className={cn("rounded-lg border border-border bg-surface", className)}>
      {(title || actions) && (
        <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          {title && <h2 className="text-sm font-medium">{title}</h2>}
          {actions}
        </header>
      )}
      <div className={cn(padded && "p-5")}>{children}</div>
    </section>
  );
}

/** Responsive data table: a real table on md+ screens, stacked cards on mobile (pass renderCard). */
export function DataTable<Row>({
  rows,
  columns,
  rowKey,
  renderCard,
  onRowClick,
  caption,
}: {
  rows: Row[];
  columns: { key: string; header: string; cell: (r: Row) => ReactNode; className?: string; align?: "start" | "end" }[];
  rowKey: (r: Row) => string;
  renderCard: (r: Row) => ReactNode;
  onRowClick?: (r: Row) => void;
  caption?: string;
}) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="border-b border-border text-xs tracking-wider text-muted uppercase">
              {columns.map((c) => (
                <th key={c.key} scope="col" className={cn("px-4 py-3 font-medium whitespace-nowrap", c.align === "end" ? "text-end" : "text-start", c.className)}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr
                key={rowKey(r)}
                onClick={onRowClick ? () => onRowClick(r) : undefined}
                className={cn("transition-colors", onRowClick && "cursor-pointer hover:bg-surface-2/60")}
              >
                {columns.map((c) => (
                  <td key={c.key} className={cn("px-4 py-3 align-middle", c.align === "end" ? "text-end" : "text-start", c.className)}>
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-border md:hidden">
        {rows.map((r) => (
          <li key={rowKey(r)}>{renderCard(r)}</li>
        ))}
      </ul>
    </>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3 p-5">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton h-12 rounded" />
      ))}
    </div>
  );
}
