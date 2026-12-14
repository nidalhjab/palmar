"use client";

import Link from "next/link";
import { useAdminProduct, useAttributes } from "@/hooks/admin/use-admin-products";
import { useI18n } from "@/providers/i18n-provider";
import { ProductForm, ProductFormSkeleton } from "./product-form";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { buttonClasses } from "@/components/ui/button";
import { ApiClientError } from "@/lib/http";

/** Loads attributes (and the product when editing) before mounting the form with its initial values. */
export function ProductEditor({ id }: { id?: string }) {
  const { t } = useI18n();
  const attrs = useAttributes();
  const product = useAdminProduct(id);

  if (attrs.isLoading || (id && product.isLoading)) return <ProductFormSkeleton />;
  if (id && product.error instanceof ApiClientError && product.error.code === "NOT_FOUND") {
    return (
      <EmptyState
        title={t("errors.NOT_FOUND")}
        action={
          <Link href="/adminPalmar/products" className={buttonClasses("outline")}>
            {t("admin.nav.products")}
          </Link>
        }
      />
    );
  }
  if (attrs.isError || (id && product.isError)) {
    return <ErrorState title={t("common.somethingWrong")} onRetry={() => (attrs.refetch(), product.refetch())} retryLabel={t("common.retry")} />;
  }
  return <ProductForm key={product.data?.updatedAt ?? "new"} product={product.data} />;
}
