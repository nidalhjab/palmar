"use client";

import { useState } from "react";
import { useEndSale, useSales } from "@/hooks/admin/use-admin-sales";
import { useUrlFilters } from "@/hooks/use-url-filters";
import { useI18n } from "@/providers/i18n-provider";
import { useToast } from "@/providers/toast-provider";
import { AdminPageHeader } from "./admin-shell";
import { DataTable, Panel, TableSkeleton } from "./admin-ui";
import { SearchInput } from "./search-input";
import { SaleFormDialog } from "./sale-form-dialog";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { CalendarIcon, GridIcon, PencilIcon, PercentIcon, PlusIcon } from "@/components/ui/icons";
import { Pagination } from "@/components/ui/pagination";
import { ProductImage } from "@/components/products/product-image";
import { ApiClientError } from "@/lib/http";
import { DISPLAY_TIMEZONE, formatDate, zonedDayStartUtc } from "@/lib/dates";
import { formatPrice } from "@/lib/money";
import { applyPercentOff } from "@/lib/pricing";
import { pick } from "@/lib/i18n/localized";
import { cn } from "@/lib/cn";
import type { AdminSaleDTO, SaleStatus } from "@/types/dto";

const FILTER_KEYS = ["q", "status"] as const;
const STATUS_TONE: Record<SaleStatus, BadgeTone> = { active: "success", scheduled: "info", ended: "neutral" };
const DAY_MS = 86_400_000;

/** Whole days from now until `iso` (at least 1 while in the future). */
function daysUntil(iso: string) {
  return Math.max(1, Math.ceil((new Date(iso).getTime() - Date.now()) / DAY_MS));
}

function StatusBadge({ status }: { status: SaleStatus }) {
  const { t } = useI18n();
  return (
    <Badge tone={STATUS_TONE[status]} dot>
      {t(`admin.sales.status.${status}`)}
    </Badge>
  );
}

function TargetCell({ sale }: { sale: AdminSaleDTO }) {
  const { t, locale } = useI18n();
  const name = pick(locale, sale.target.nameEn, sale.target.nameAr);
  return (
    <span className="flex items-center gap-3">
      <span className="relative flex h-12 w-10 shrink-0 items-center justify-center overflow-hidden rounded bg-surface-2 text-muted">
        {sale.scope === "PRODUCT" ? <ProductImage src={sale.target.image} alt="" sizes="40px" /> : <GridIcon size={18} />}
      </span>
      <span className="flex min-w-0 max-w-48 flex-col gap-0.5 xl:max-w-72">
        <span className="truncate font-medium">{sale.name || name}</span>
        <span className="truncate text-xs text-muted">
          {sale.scope === "CATEGORY"
            ? `${sale.name ? `${name} · ` : ""}${t("admin.sales.wholeCategory", { count: sale.target.productCount ?? 0 })}`
            : sale.name
              ? name
              : t("admin.sales.singleProduct")}
        </span>
      </span>
    </span>
  );
}

function DiscountCell({ sale }: { sale: AdminSaleDTO }) {
  const { locale } = useI18n();
  return (
    <span className="flex flex-col items-start gap-1">
      <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums", sale.status === "ended" ? "bg-surface-2 text-muted" : "bg-accent-soft text-accent")} dir="ltr">
        −{sale.percentOff}%
      </span>
      {sale.target.price !== null && (
        <span className="flex items-baseline gap-1.5 text-xs tabular-nums">
          <span className="font-medium">{formatPrice(applyPercentOff(sale.target.price, sale.percentOff), locale)}</span>
          <s className="text-muted">{formatPrice(sale.target.price, locale)}</s>
        </span>
      )}
    </span>
  );
}

function PeriodCell({ sale, withStatus }: { sale: AdminSaleDTO; withStatus?: boolean }) {
  const { t, locale } = useI18n();
  const relative =
    sale.status === "scheduled"
      ? t("admin.sales.startsIn", { count: daysUntil(sale.startsAt) })
      : sale.status === "active" && sale.endsAt
        ? t("admin.sales.endsIn", { count: daysUntil(sale.endsAt) })
        : null;
  return (
    <span className="flex flex-col items-start gap-1">
      {withStatus && <StatusBadge status={sale.status} />}
      <span className="flex flex-wrap items-center gap-x-1.5">
        <CalendarIcon size={14} className="shrink-0 text-muted" />
        <span className="whitespace-nowrap">{formatDate(sale.startsAt, locale)}</span>
        <span className="text-muted" aria-hidden>
          {locale === "ar" ? "←" : "→"}
        </span>
        <span className="sr-only">{t("admin.sales.to")}</span>
        {sale.endDate ? (
          <span className="whitespace-nowrap">{formatDate(zonedDayStartUtc(sale.endDate, DISPLAY_TIMEZONE), locale)}</span>
        ) : (
          <span className="whitespace-nowrap text-muted">{t("admin.sales.noEnd")}</span>
        )}
      </span>
      {relative && <span className={cn("text-xs", sale.status === "active" && sale.endsAt && daysUntil(sale.endsAt) <= 1 ? "text-warning" : "text-muted")}>{relative}</span>}
    </span>
  );
}

export function SalesView() {
  const { t } = useI18n();
  const toast = useToast();
  const { values, page, set } = useUrlFilters(FILTER_KEYS);
  const status = values.status || "all";
  const list = useSales({ q: values.q || undefined, status, page });
  const end = useEndSale();
  const [editing, setEditing] = useState<{ sale: AdminSaleDTO | null } | null>(null);
  const [ending, setEnding] = useState<AdminSaleDTO | null>(null);

  const counts = list.data?.counts;
  const tabs: { v: string; label: string; count?: number }[] = [
    { v: "all", label: t("admin.sales.filterAll"), count: counts?.all },
    { v: "active", label: t("admin.sales.status.active"), count: counts?.active },
    { v: "scheduled", label: t("admin.sales.status.scheduled"), count: counts?.scheduled },
    { v: "ended", label: t("admin.sales.status.ended"), count: counts?.ended },
  ];

  const confirmEnd = () => {
    if (!ending) return;
    end.mutate(ending.id, {
      onSuccess: (r) => {
        toast.success(t(r.deleted ? "admin.sales.deleted" : "admin.sales.ended"));
        setEnding(null);
      },
      onError: (err) => toast.error(t(`errors.${err instanceof ApiClientError ? err.code : "INTERNAL_ERROR"}`)),
    });
  };

  const actions = (s: AdminSaleDTO) => (
    <span className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
      <Button size="icon" variant="ghost" onClick={() => setEditing({ sale: s })} aria-label={`${t("common.edit")} — ${s.name ?? s.target.nameEn}`}>
        <PencilIcon size={17} />
      </Button>
      <Button size="sm" variant="ghost" className="text-danger! hover:bg-danger-soft" onClick={() => setEnding(s)}>
        {s.status === "active" ? t("admin.sales.end") : t("common.delete")}
      </Button>
    </span>
  );

  const newSale = (
    <Button onClick={() => setEditing({ sale: null })}>
      <PlusIcon size={18} />
      {t("admin.sales.new")}
    </Button>
  );

  return (
    <>
      <AdminPageHeader title={t("admin.sales.title")} subtitle={t("admin.sales.subtitle")} actions={newSale} />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row">
        <SearchInput value={values.q} onChange={(q) => set({ q })} placeholder={t("admin.sales.searchPlaceholder")} />
        <div className="flex overflow-x-auto rounded-md border border-border bg-surface p-1" role="group" aria-label={t("admin.sales.statusFilter")}>
          {tabs.map((o) => (
            <button
              key={o.v}
              type="button"
              aria-pressed={status === o.v}
              onClick={() => set({ status: o.v === "all" ? "" : o.v })}
              className={cn(
                "inline-flex min-h-9 items-center gap-2 rounded px-3 text-sm whitespace-nowrap transition-colors",
                status === o.v ? "bg-fg text-bg" : "text-muted hover:text-fg",
              )}
            >
              {o.label}
              {o.count !== undefined && (
                <span className={cn("rounded-full px-1.5 text-xs tabular-nums", status === o.v ? "bg-bg/20" : "bg-surface-2")}>{o.count}</span>
              )}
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
          <EmptyState
            className="m-5"
            icon={<PercentIcon />}
            title={values.q || status !== "all" ? t("admin.sales.emptyFiltered") : t("admin.sales.empty")}
            body={values.q || status !== "all" ? undefined : t("admin.sales.emptyBody")}
            action={values.q || status !== "all" ? undefined : newSale}
          />
        ) : (
          <div className={list.isPlaceholderData ? "opacity-60 transition-opacity" : ""}>
            <DataTable<AdminSaleDTO>
              rows={list.data.items}
              rowKey={(s) => s.id}
              caption={t("admin.sales.title")}
              onRowClick={(s) => setEditing({ sale: s })}
              columns={[
                { key: "target", header: t("admin.sales.colTarget"), cell: (s) => <TargetCell sale={s} /> },
                { key: "discount", header: t("admin.sales.discount"), cell: (s) => <DiscountCell sale={s} /> },
                { key: "period", header: t("admin.sales.colPeriod"), cell: (s) => <PeriodCell sale={s} withStatus /> },
                { key: "actions", header: "", align: "end", cell: actions },
              ]}
              renderCard={(s) => (
                <div className="flex flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <TargetCell sale={s} />
                    <StatusBadge status={s.status} />
                  </div>
                  <div className="flex items-end justify-between gap-3 text-sm">
                    <DiscountCell sale={s} />
                    <PeriodCell sale={s} />
                  </div>
                  {actions(s)}
                </div>
              )}
            />
          </div>
        )}
      </Panel>
      {list.data && <Pagination className="mt-6" page={list.data.page} totalPages={list.data.totalPages} onChange={(p) => set({ page: p })} />}

      <SaleFormDialog open={editing !== null} sale={editing?.sale ?? null} onClose={() => setEditing(null)} />

      <ConfirmDialog
        open={ending !== null}
        tone="danger"
        loading={end.isPending}
        title={ending?.status === "active" ? t("admin.sales.endTitle") : t("admin.sales.deleteTitle")}
        description={ending?.status === "active" ? t("admin.sales.endBody") : t("admin.sales.deleteBody")}
        confirmLabel={ending?.status === "active" ? t("admin.sales.endNow") : t("common.delete")}
        onConfirm={confirmEnd}
        onClose={() => setEnding(null)}
      />
    </>
  );
}
