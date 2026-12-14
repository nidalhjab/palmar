"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDashboard } from "@/hooks/admin/use-admin-orders";
import { useAdminMe } from "@/hooks/admin/use-admin-auth";
import { useI18n } from "@/providers/i18n-provider";
import { AdminPageHeader } from "./admin-shell";
import { DataTable, Panel, TableSkeleton } from "./admin-ui";
import { StatusBadge } from "@/components/orders/status-badge";
import { buttonClasses } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/empty-state";
import { AlertIcon, ArrowRightIcon, BoxIcon, PlusIcon, ReceiptIcon, TagIcon } from "@/components/ui/icons";
import { formatPrice } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { cn } from "@/lib/cn";
import type { AdminOrderSummary } from "@/types/dto";

function Stat({ label, value, href, tone, loading }: { label: string; value?: number; href: string; tone?: "warning" | "danger" | "brand"; loading?: boolean }) {
  return (
    <Link href={href} className="group flex flex-col gap-3 rounded-lg border border-border bg-surface p-5 transition-[border-color,box-shadow] hover:border-border-strong hover:shadow-soft">
      <span className="text-xs tracking-wide text-muted">{label}</span>
      {loading ? (
        <span className="skeleton h-8 w-14 rounded" />
      ) : (
        <span
          className={cn(
            "font-display text-3xl font-light tabular-nums",
            tone === "warning" && value ? "text-warning" : tone === "danger" && value ? "text-danger" : tone === "brand" && value ? "text-brand" : "text-fg",
          )}
        >
          {value ?? 0}
        </span>
      )}
    </Link>
  );
}

export function DashboardView() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const me = useAdminMe();
  const { data, isLoading, isError, refetch } = useDashboard();

  return (
    <>
      <AdminPageHeader
        title={t("admin.dashboard.title")}
        subtitle={me.data ? t("admin.dashboard.welcome", { name: me.data.username }) : undefined}
        actions={
          <Link href="/adminPalmar/products/new" className={buttonClasses("primary")}>
            <PlusIcon size={18} />
            {t("admin.dashboard.addProduct")}
          </Link>
        }
      />
      {isError ? (
        <ErrorState title={t("common.somethingWrong")} onRetry={() => refetch()} retryLabel={t("common.retry")} />
      ) : (
        <div className="flex flex-col gap-8">
          <div>
            <h2 className="mb-3 text-xs font-medium tracking-[0.2em] text-muted uppercase">{t("admin.dashboard.orders")}</h2>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <Stat loading={isLoading} label={t("admin.dashboard.pending")} value={data?.pendingOrders} href="/adminPalmar/orders?status=PENDING_APPROVAL" tone="warning" />
              <Stat loading={isLoading} label={t("admin.dashboard.inProgress")} value={data?.inProgressOrders} href="/adminPalmar/orders?status=IN_PROGRESS" tone="brand" />
              <Stat loading={isLoading} label={t("admin.dashboard.onTheWay")} value={data?.onTheWayOrders} href="/adminPalmar/orders?status=ON_THE_WAY" />
              <Stat loading={isLoading} label={t("admin.dashboard.completed")} value={data?.completedOrders} href="/adminPalmar/orders?status=DONE" />
            </div>
          </div>
          <div>
            <h2 className="mb-3 text-xs font-medium tracking-[0.2em] text-muted uppercase">{t("admin.dashboard.catalog")}</h2>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <Stat loading={isLoading} label={t("admin.dashboard.totalProducts")} value={data?.totalProducts} href="/adminPalmar/products" />
              <Stat loading={isLoading} label={t("admin.dashboard.publishedProducts")} value={data?.publishedProducts} href="/adminPalmar/products?status=published" />
              <Stat loading={isLoading} label={t("admin.dashboard.lowStock")} value={data?.lowStockVariants} href="/adminPalmar/inventory?stock=low" tone="warning" />
              <Stat loading={isLoading} label={t("admin.dashboard.outOfStock")} value={data?.outOfStockVariants} href="/adminPalmar/inventory?stock=out" tone="danger" />
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1fr_18rem]">
            <Panel
              title={t("admin.dashboard.recentOrders")}
              padded={false}
              actions={
                <Link href="/adminPalmar/orders" className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-fg">
                  {t("common.viewAll")} <ArrowRightIcon size={14} />
                </Link>
              }
            >
              {isLoading ? (
                <TableSkeleton rows={4} />
              ) : !data?.recentOrders.length ? (
                <p className="px-5 py-12 text-center text-sm text-muted">{t("admin.dashboard.noOrders")}</p>
              ) : (
                <DataTable<AdminOrderSummary>
                  rows={data.recentOrders}
                  rowKey={(o) => o.id}
                  onRowClick={(o) => router.push(`/adminPalmar/orders/${o.id}`)}
                  columns={[
                    { key: "n", header: t("admin.orders.order"), cell: (o) => <span className="font-mono text-xs" dir="ltr">{o.orderNumber}</span> },
                    { key: "c", header: t("admin.orders.customer"), cell: (o) => o.customerName },
                    { key: "d", header: t("admin.orders.date"), cell: (o) => <span className="text-muted">{formatDateTime(o.createdAt, locale)}</span> },
                    { key: "s", header: t("admin.orders.status"), cell: (o) => <StatusBadge status={o.status} /> },
                    { key: "t", header: t("admin.orders.total"), align: "end", cell: (o) => <span className="tabular-nums">{formatPrice(o.subtotal, locale)}</span> },
                  ]}
                  renderCard={(o) => (
                    <Link href={`/adminPalmar/orders/${o.id}`} className="flex items-center justify-between gap-3 px-5 py-4">
                      <div className="flex flex-col gap-1">
                        <span className="font-mono text-xs" dir="ltr">{o.orderNumber}</span>
                        <span className="text-sm">{o.customerName}</span>
                        <span className="text-xs text-muted">{formatDateTime(o.createdAt, locale)}</span>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <StatusBadge status={o.status} />
                        <span className="text-sm tabular-nums">{formatPrice(o.subtotal, locale)}</span>
                      </div>
                    </Link>
                  )}
                />
              )}
            </Panel>
            <Panel title={t("admin.dashboard.quickActions")}>
              <div className="flex flex-col gap-2">
                {[
                  { href: "/adminPalmar/products/new", icon: <TagIcon size={18} />, label: t("admin.dashboard.addProduct") },
                  { href: "/adminPalmar/orders?status=PENDING_APPROVAL", icon: <ReceiptIcon size={18} />, label: t("admin.dashboard.reviewPending") },
                  { href: "/adminPalmar/inventory?stock=low", icon: <AlertIcon size={18} />, label: t("admin.dashboard.checkInventory") },
                  { href: "/adminPalmar/inventory", icon: <BoxIcon size={18} />, label: t("admin.nav.inventory") },
                ].map((a) => (
                  <Link key={a.href} href={a.href} className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors hover:bg-surface-2">
                    <span className="text-muted">{a.icon}</span>
                    {a.label}
                  </Link>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}
