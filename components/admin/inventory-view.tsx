"use client";

import Link from "next/link";
import { useState } from "react";
import { useInventory, useUpdateStock } from "@/hooks/admin/use-admin-inventory";
import { useAttributes } from "@/hooks/admin/use-admin-products";
import { useUrlFilters } from "@/hooks/use-url-filters";
import { useI18n } from "@/providers/i18n-provider";
import { useToast } from "@/providers/toast-provider";
import { AdminPageHeader } from "./admin-shell";
import { DataTable, Panel, TableSkeleton } from "./admin-ui";
import { SearchInput } from "./search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { BoxIcon } from "@/components/ui/icons";
import { Input, Select } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { ProductImage } from "@/components/products/product-image";
import { ApiClientError } from "@/lib/http";
import { stockLevel } from "@/lib/inventory";
import { pick } from "@/lib/i18n/localized";
import { cn } from "@/lib/cn";
import type { InventoryRow } from "@/types/dto";

const FILTER_KEYS = ["q", "categoryId", "stock"] as const;

function LevelBadge({ qty }: { qty: number }) {
  const { t } = useI18n();
  const level = stockLevel(qty);
  return (
    <Badge tone={level === "out" ? "danger" : level === "low" ? "warning" : "success"} dot>
      {level === "out" ? t("admin.inventory.out") : level === "low" ? t("admin.inventory.low") : t("admin.inventory.inStock")}
    </Badge>
  );
}

/** Inline stock editor: saves on Enter / button, only when the value changed. */
function StockEditor({ row }: { row: InventoryRow }) {
  const { t } = useI18n();
  const toast = useToast();
  const update = useUpdateStock();
  const [value, setValue] = useState(String(row.stockQuantity));
  const [prev, setPrev] = useState(row.stockQuantity);
  if (prev !== row.stockQuantity) {
    setPrev(row.stockQuantity);
    setValue(String(row.stockQuantity));
  }
  const parsed = Number(value);
  const valid = value !== "" && Number.isInteger(parsed) && parsed >= 0 && parsed <= 100000;
  const changed = valid && parsed !== row.stockQuantity;

  const commit = () => {
    if (!changed) return;
    update.mutate(
      { variantId: row.variantId, stockQuantity: parsed },
      {
        onSuccess: () => toast.success(t("admin.inventory.updated")),
        onError: (err) => {
          setValue(String(row.stockQuantity));
          toast.error(t(`errors.${err instanceof ApiClientError ? err.code : "INTERNAL_ERROR"}`));
        },
      },
    );
  };

  return (
    <form
      className="flex items-center justify-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        commit();
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <Input
        type="number"
        min={0}
        inputMode="numeric"
        dir="ltr"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-invalid={!valid || undefined}
        aria-label={`${t("admin.inventory.quantity")} — ${row.sku}`}
        className={cn("h-9 w-24 text-end tabular-nums", changed && "border-ring")}
      />
      <Button type="submit" size="sm" variant={changed ? "primary" : "outline"} disabled={!changed} loading={update.isPending}>
        {t("admin.inventory.update")}
      </Button>
    </form>
  );
}

export function InventoryView() {
  const { t, locale } = useI18n();
  const { values, page, set } = useUrlFilters(FILTER_KEYS);
  const attrs = useAttributes();
  const list = useInventory({ q: values.q || undefined, categoryId: values.categoryId || undefined, stock: values.stock || undefined, page });

  const variantLabel = (r: InventoryRow) =>
    [r.color && pick(locale, r.color.nameEn, r.color.nameAr), r.size].filter(Boolean).join(" / ") || t("admin.inventory.noOptions");

  return (
    <>
      <AdminPageHeader title={t("admin.inventory.title")} subtitle={t("admin.inventory.subtitle")} />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <SearchInput value={values.q} onChange={(q) => set({ q })} placeholder={t("admin.inventory.searchPlaceholder")} />
        <Select value={values.categoryId} onChange={(e) => set({ categoryId: e.target.value })} className="sm:w-52" aria-label={t("admin.products.category")}>
          <option value="">{t("shop.allCategories")}</option>
          {attrs.data?.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {pick(locale, c.nameEn, c.nameAr)}
            </option>
          ))}
        </Select>
        <div className="flex rounded-md border border-border bg-surface p-1" role="group" aria-label={t("admin.inventory.level")}>
          {[
            { v: "", label: t("admin.inventory.filterAll") },
            { v: "low", label: t("admin.inventory.filterLow") },
            { v: "out", label: t("admin.inventory.filterOut") },
          ].map((o) => (
            <button
              key={o.v || "all"}
              type="button"
              aria-pressed={values.stock === o.v}
              onClick={() => set({ stock: o.v })}
              className={cn("rounded px-3 py-1.5 text-sm whitespace-nowrap transition-colors", values.stock === o.v ? "bg-fg text-bg" : "text-muted hover:text-fg")}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <Panel padded={false}>
        {list.isLoading ? (
          <TableSkeleton />
        ) : list.isError ? (
          <div className="p-5">
            <ErrorState title={t("common.somethingWrong")} onRetry={() => list.refetch()} retryLabel={t("common.retry")} />
          </div>
        ) : !list.data?.items.length ? (
          <EmptyState className="m-5" icon={<BoxIcon />} title={t("admin.inventory.empty")} />
        ) : (
          <div className={list.isPlaceholderData ? "opacity-60 transition-opacity" : ""}>
            <DataTable<InventoryRow>
              rows={list.data.items}
              rowKey={(r) => r.variantId}
              caption={t("admin.inventory.title")}
              columns={[
                {
                  key: "product",
                  header: t("admin.inventory.product"),
                  cell: (r) => (
                    <Link href={`/adminPalmar/products/${r.productId}`} className="flex items-center gap-3">
                      <span className="relative h-12 w-10 shrink-0 overflow-hidden rounded bg-surface-2">
                        <ProductImage src={r.image} alt="" sizes="40px" />
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-medium">{r.productTitle}</span>
                        <span className="text-xs text-muted">{pick(locale, r.categoryNameEn, r.categoryNameAr)}</span>
                      </span>
                    </Link>
                  ),
                },
                {
                  key: "variant",
                  header: t("admin.inventory.variant"),
                  cell: (r) => (
                    <span className="inline-flex items-center gap-2">
                      {r.color && <span className="size-3 rounded-full border border-black/15 dark:border-white/25" style={{ backgroundColor: r.color.hexCode }} />}
                      {variantLabel(r)}
                    </span>
                  ),
                },
                { key: "sku", header: t("admin.inventory.sku"), cell: (r) => <span className="font-mono text-xs text-muted" dir="ltr">{r.sku}</span> },
                { key: "level", header: t("admin.inventory.level"), cell: (r) => <LevelBadge qty={r.stockQuantity} /> },
                { key: "qty", header: t("admin.inventory.quantity"), align: "end", cell: (r) => <StockEditor row={r} /> },
              ]}
              renderCard={(r) => (
                <div className="flex flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className="truncate text-sm font-medium">{r.productTitle}</span>
                      <span className="inline-flex items-center gap-2 text-xs text-muted">
                        {r.color && <span className="size-2.5 rounded-full" style={{ backgroundColor: r.color.hexCode }} />}
                        {variantLabel(r)} · <span dir="ltr" className="font-mono">{r.sku}</span>
                      </span>
                    </div>
                    <LevelBadge qty={r.stockQuantity} />
                  </div>
                  <StockEditor row={r} />
                </div>
              )}
            />
          </div>
        )}
      </Panel>
      {list.data && <Pagination className="mt-6" page={list.data.page} totalPages={list.data.totalPages} onChange={(p) => set({ page: p })} />}
    </>
  );
}
