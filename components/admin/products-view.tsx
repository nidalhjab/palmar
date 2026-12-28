"use client";

import Link from "next/link";
import { useState } from "react";
import { useAdminProducts, useArchiveProduct, useAttributes, useProductFlags } from "@/hooks/admin/use-admin-products";
import { useUrlFilters } from "@/hooks/use-url-filters";
import { useI18n } from "@/providers/i18n-provider";
import { useToast } from "@/providers/toast-provider";
import { AdminPageHeader } from "./admin-shell";
import { DataTable, Panel, TableSkeleton } from "./admin-ui";
import { SearchInput } from "./search-input";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { EyeIcon, EyeOffIcon, PlusIcon, StarIcon, TagIcon, TrashIcon } from "@/components/ui/icons";
import { Select } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { ProductImage } from "@/components/products/product-image";
import { ApiClientError } from "@/lib/http";
import { formatPrice } from "@/lib/money";
import { pick } from "@/lib/i18n/localized";
import type { AdminProductListItem } from "@/types/dto";

type Pending = { kind: "archive" | "publish" | "hide"; product: AdminProductListItem } | null;
const FILTER_KEYS = ["q", "categoryId", "status"] as const;

export function ProductsView() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const { values, page, set } = useUrlFilters(FILTER_KEYS);
  const attrs = useAttributes();
  const list = useAdminProducts({ q: values.q || undefined, categoryId: values.categoryId || undefined, status: values.status || undefined, page });
  const flags = useProductFlags();
  const archive = useArchiveProduct();
  const [pending, setPending] = useState<Pending>(null);

  const onError = (err: unknown) => toast.error(t(`errors.${err instanceof ApiClientError ? err.code : "INTERNAL_ERROR"}`));

  const confirm = async () => {
    if (!pending) return;
    try {
      if (pending.kind === "archive") {
        await archive.mutateAsync(pending.product.id);
        toast.success(t("admin.products.archived"));
      } else {
        await flags.mutateAsync({ id: pending.product.id, isPublished: pending.kind === "publish" });
        toast.success(t(pending.kind === "publish" ? "admin.products.publishedToast" : "admin.products.hiddenToast"));
      }
      setPending(null);
    } catch (err) {
      onError(err);
    }
  };

  const toggleFeatured = (p: AdminProductListItem) => flags.mutate({ id: p.id, isFeatured: !p.isFeatured }, { onError });

  const stockCell = (p: AdminProductListItem) => (
    <div className="flex flex-col gap-1">
      <span className="tabular-nums">{p.totalStock}</span>
      <span className="flex gap-1.5">
        {p.outOfStockCount > 0 && <Badge tone="danger">{t("admin.products.outCount", { count: p.outOfStockCount })}</Badge>}
        {p.lowStockCount > 0 && <Badge tone="warning">{t("admin.products.lowCount", { count: p.lowStockCount })}</Badge>}
      </span>
    </div>
  );

  const actions = (p: AdminProductListItem) => (
    <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
      <button
        onClick={() => toggleFeatured(p)}
        className="inline-flex size-9 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-accent"
        aria-label={t("admin.products.featured")}
        aria-pressed={p.isFeatured}
        title={t("admin.products.featured")}
      >
        <StarIcon size={18} filled={p.isFeatured} className={p.isFeatured ? "text-accent" : ""} />
      </button>
      <button
        onClick={() => setPending({ kind: p.isPublished ? "hide" : "publish", product: p })}
        className="inline-flex size-9 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-fg"
        aria-label={p.isPublished ? t("admin.products.hide") : t("admin.products.publish")}
        title={p.isPublished ? t("admin.products.hide") : t("admin.products.publish")}
      >
        {p.isPublished ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
      </button>
      <Link href={`/adminPalmar/products/${p.id}`} className={buttonClasses("ghost", "sm")}>
        {t("common.edit")}
      </Link>
      <button
        onClick={() => setPending({ kind: "archive", product: p })}
        className="inline-flex size-9 items-center justify-center rounded-md text-muted hover:bg-danger-soft hover:text-danger"
        aria-label={t("admin.products.archive")}
        title={t("admin.products.archive")}
      >
        <TrashIcon size={18} />
      </button>
    </div>
  );

  const hasFilters = Boolean(values.q || values.categoryId || values.status);

  return (
    <>
      <AdminPageHeader
        title={t("admin.products.title")}
        subtitle={t("admin.products.subtitle")}
        actions={
          <Link href="/adminPalmar/products/new" className={buttonClasses("primary")}>
            <PlusIcon size={18} /> {t("admin.products.add")}
          </Link>
        }
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <SearchInput value={values.q} onChange={(q) => set({ q })} placeholder={t("admin.products.searchPlaceholder")} />
        <Select value={values.categoryId} onChange={(e) => set({ categoryId: e.target.value })} className="sm:w-52" aria-label={t("admin.products.category")}>
          <option value="">{t("shop.allCategories")}</option>
          {attrs.data?.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {pick(locale, c.nameEn, c.nameAr)}
            </option>
          ))}
        </Select>
        <Select value={values.status} onChange={(e) => set({ status: e.target.value })} className="sm:w-44" aria-label={t("admin.products.status")}>
          <option value="">{t("admin.products.allStatuses")}</option>
          <option value="published">{t("admin.products.published")}</option>
          <option value="hidden">{t("admin.products.hidden")}</option>
        </Select>
      </div>

      <Panel padded={false}>
        {list.isLoading ? (
          <TableSkeleton />
        ) : list.isError ? (
          <div className="p-5">
            <ErrorState title={t("common.somethingWrong")} onRetry={() => list.refetch()} retryLabel={t("common.retry")} />
          </div>
        ) : !list.data?.items.length ? (
          <EmptyState
            className="m-5"
            icon={<TagIcon />}
            title={hasFilters ? t("admin.products.noMatch") : t("admin.products.empty")}
            body={hasFilters ? undefined : t("admin.products.emptyBody")}
            action={
              !hasFilters && (
                <Link href="/adminPalmar/products/new" className={buttonClasses("primary")}>
                  {t("admin.products.add")}
                </Link>
              )
            }
          />
        ) : (
          <div className={list.isPlaceholderData ? "opacity-60 transition-opacity" : ""}>
            <DataTable<AdminProductListItem>
              rows={list.data.items}
              rowKey={(p) => p.id}
              caption={t("admin.products.title")}
              columns={[
                {
                  key: "product",
                  header: t("admin.products.product"),
                  cell: (p) => (
                    <Link href={`/adminPalmar/products/${p.id}`} className="flex items-center gap-3">
                      <span className="relative h-14 w-11 shrink-0 overflow-hidden rounded bg-surface-2">
                        <ProductImage src={p.image} alt="" sizes="44px" />
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-medium">{p.title}</span>
                        <span className="truncate text-xs text-muted" dir="ltr">
                          /{p.slug}
                        </span>
                      </span>
                    </Link>
                  ),
                },
                { key: "cat", header: t("admin.products.category"), cell: (p) => <span className="text-muted">{pick(locale, p.category.nameEn, p.category.nameAr)}</span> },
                {
                  key: "price",
                  header: t("admin.products.price"),
                  cell: (p) =>
                    p.sale ? (
                      <span className="flex flex-col gap-0.5 tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="font-medium text-accent">{formatPrice(p.sale.price, locale)}</span>
                          <span className="rounded-full bg-accent-soft px-1.5 text-[11px] font-semibold text-accent" dir="ltr">
                            −{p.sale.percentOff}%
                          </span>
                        </span>
                        <s className="text-xs text-muted">{formatPrice(p.price, locale)}</s>
                      </span>
                    ) : (
                      <span className="tabular-nums">{formatPrice(p.price, locale)}</span>
                    ),
                },
                { key: "stock", header: t("admin.products.stock"), cell: stockCell },
                {
                  key: "status",
                  header: t("admin.products.status"),
                  cell: (p) => <Badge tone={p.isPublished ? "success" : "neutral"} dot>{p.isPublished ? t("admin.products.published") : t("admin.products.hidden")}</Badge>,
                },
                { key: "actions", header: t("admin.products.actions"), align: "end", cell: actions },
              ]}
              renderCard={(p) => (
                <div className="flex gap-3 p-4">
                  <Link href={`/adminPalmar/products/${p.id}`} className="relative h-20 w-16 shrink-0 overflow-hidden rounded bg-surface-2">
                    <ProductImage src={p.image} alt="" sizes="64px" />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <Link href={`/adminPalmar/products/${p.id}`} className="truncate text-sm font-medium">
                        {p.title}
                      </Link>
                      <Badge tone={p.isPublished ? "success" : "neutral"} dot>
                        {p.isPublished ? t("admin.products.published") : t("admin.products.hidden")}
                      </Badge>
                    </div>
                    <span className="text-xs text-muted">
                      {pick(locale, p.category.nameEn, p.category.nameAr)} · {formatPrice(p.sale?.price ?? p.price, locale)}{p.sale && ` (−${p.sale.percentOff}%)`} · {t("admin.products.stock")} {p.totalStock}
                    </span>
                    {actions(p)}
                  </div>
                </div>
              )}
            />
          </div>
        )}
      </Panel>
      {list.data && <Pagination className="mt-6" page={list.data.page} totalPages={list.data.totalPages} onChange={(p) => set({ page: p })} />}

      <ConfirmDialog
        open={!!pending}
        onClose={() => setPending(null)}
        onConfirm={confirm}
        loading={archive.isPending || flags.isPending}
        tone={pending?.kind === "archive" ? "danger" : "primary"}
        title={
          pending?.kind === "archive" ? t("admin.products.confirmArchiveTitle") : pending?.kind === "hide" ? t("admin.products.confirmHideTitle") : t("admin.products.confirmPublishTitle")
        }
        description={
          pending &&
          t(pending.kind === "archive" ? "admin.products.confirmArchiveBody" : pending.kind === "hide" ? "admin.products.confirmHideBody" : "admin.products.confirmPublishBody", {
            title: pending.product.title,
          })
        }
        confirmLabel={pending?.kind === "archive" ? t("admin.products.archive") : pending?.kind === "hide" ? t("admin.products.hide") : t("admin.products.publish")}
      />
    </>
  );
}
