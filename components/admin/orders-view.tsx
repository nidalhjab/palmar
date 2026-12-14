"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOrders } from "@/hooks/admin/use-admin-orders";
import { useUrlFilters } from "@/hooks/use-url-filters";
import { useI18n } from "@/providers/i18n-provider";
import { AdminPageHeader } from "./admin-shell";
import { DataTable, Panel, TableSkeleton } from "./admin-ui";
import { SearchInput } from "./search-input";
import { StatusBadge } from "@/components/orders/status-badge";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { ReceiptIcon } from "@/components/ui/icons";
import { Input, Select } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { ORDER_STATUSES } from "@/lib/orders/status";
import { formatPrice } from "@/lib/money";
import { DISPLAY_TIMEZONE, formatDateTime } from "@/lib/dates";
import { cn } from "@/lib/cn";
import type { AdminOrderSummary } from "@/types/dto";

const FILTER_KEYS = ["q", "status", "from", "to", "sort"] as const;

export function OrdersView() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { values, page, set } = useUrlFilters(FILTER_KEYS);
  const list = useOrders({
    q: values.q || undefined,
    status: values.status || undefined,
    from: values.from || undefined,
    to: values.to || undefined,
    sort: values.sort || undefined,
    page,
  });
  const hasFilters = Boolean(values.q || values.status || values.from || values.to);

  return (
    <>
      <AdminPageHeader title={t("admin.orders.title")} subtitle={t("admin.orders.subtitle")} />

      <div className="mb-3 flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label={t("admin.orders.status")}>
        {["", ...ORDER_STATUSES].map((s) => (
          <button
            key={s || "all"}
            role="tab"
            aria-selected={values.status === s}
            onClick={() => set({ status: s })}
            className={cn(
              "shrink-0 rounded-md px-3 py-2 text-sm whitespace-nowrap transition-colors",
              values.status === s ? "bg-fg text-bg" : "text-muted hover:bg-surface-2 hover:text-fg",
            )}
          >
            {s ? t(`status.${s}`) : t("common.all")}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end">
        <SearchInput value={values.q} onChange={(q) => set({ q })} placeholder={t("admin.orders.searchPlaceholder")} />
        <fieldset className="flex items-end gap-2">
          <legend className="sr-only">{t("admin.orders.dateRange")}</legend>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t("admin.orders.from")}
            <Input type="date" value={values.from} max={values.to || undefined} onChange={(e) => set({ from: e.target.value })} className="w-40" />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t("admin.orders.to")}
            <Input type="date" value={values.to} min={values.from || undefined} onChange={(e) => set({ to: e.target.value })} className="w-40" />
          </label>
        </fieldset>
        <Select value={values.sort || "createdAt_desc"} onChange={(e) => set({ sort: e.target.value === "createdAt_desc" ? "" : e.target.value })} className="lg:w-48" aria-label={t("admin.orders.sort")}>
          <option value="createdAt_desc">{t("admin.orders.newest")}</option>
          <option value="createdAt_asc">{t("admin.orders.oldest")}</option>
          <option value="subtotal_desc">{t("admin.orders.highest")}</option>
          <option value="subtotal_asc">{t("admin.orders.lowest")}</option>
        </Select>
        {hasFilters && (
          <button onClick={() => set({ q: "", status: "", from: "", to: "" })} className="h-11 shrink-0 text-sm text-muted underline underline-offset-4 hover:text-fg">
            {t("common.clearAll")}
          </button>
        )}
      </div>
      <p className="mb-3 text-xs text-subtle">{t("admin.orders.timezoneNote", { tz: DISPLAY_TIMEZONE })}</p>

      <Panel padded={false}>
        {list.isLoading ? (
          <TableSkeleton />
        ) : list.isError ? (
          <div className="p-5">
            <ErrorState title={t("common.somethingWrong")} onRetry={() => list.refetch()} retryLabel={t("common.retry")} />
          </div>
        ) : !list.data?.items.length ? (
          <EmptyState className="m-5" icon={<ReceiptIcon />} title={hasFilters ? t("admin.orders.empty") : t("admin.orders.noOrders")} />
        ) : (
          <div className={list.isPlaceholderData ? "opacity-60 transition-opacity" : ""}>
            <DataTable<AdminOrderSummary>
              rows={list.data.items}
              rowKey={(o) => o.id}
              caption={t("admin.orders.title")}
              onRowClick={(o) => router.push(`/adminPalmar/orders/${o.id}`)}
              columns={[
                {
                  key: "n",
                  header: t("admin.orders.order"),
                  cell: (o) => (
                    <Link href={`/adminPalmar/orders/${o.id}`} className="font-mono text-xs font-medium hover:underline" dir="ltr" onClick={(e) => e.stopPropagation()}>
                      {o.orderNumber}
                    </Link>
                  ),
                },
                {
                  key: "c",
                  header: t("admin.orders.customer"),
                  cell: (o) => (
                    <span className="flex flex-col">
                      <span>{o.customerName}</span>
                      <span className="text-xs text-muted" dir="ltr">
                        {o.customerPhone}
                      </span>
                    </span>
                  ),
                },
                { key: "d", header: t("admin.orders.date"), cell: (o) => <span className="whitespace-nowrap text-muted">{formatDateTime(o.createdAt, locale)}</span> },
                { key: "i", header: t("admin.orders.items"), cell: (o) => <span className="tabular-nums">{o.itemCount}</span> },
                { key: "s", header: t("admin.orders.status"), cell: (o) => <StatusBadge status={o.status} /> },
                { key: "t", header: t("admin.orders.total"), align: "end", cell: (o) => <span className="tabular-nums">{formatPrice(o.subtotal, locale)}</span> },
              ]}
              renderCard={(o) => (
                <Link href={`/adminPalmar/orders/${o.id}`} className="flex items-center justify-between gap-3 p-4">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="font-mono text-xs font-medium" dir="ltr">
                      {o.orderNumber}
                    </span>
                    <span className="truncate text-sm">{o.customerName}</span>
                    <span className="text-xs text-muted">{formatDateTime(o.createdAt, locale)}</span>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <StatusBadge status={o.status} />
                    <span className="text-sm tabular-nums">{formatPrice(o.subtotal, locale)}</span>
                  </div>
                </Link>
              )}
            />
          </div>
        )}
      </Panel>
      {list.data && <Pagination className="mt-6" page={list.data.page} totalPages={list.data.totalPages} onChange={(p) => set({ page: p })} />}
    </>
  );
}
