"use client";

import Link from "next/link";
import { useState } from "react";
import { useOrder, useOrderAction } from "@/hooks/admin/use-admin-orders";
import { useI18n } from "@/providers/i18n-provider";
import { useToast } from "@/providers/toast-provider";
import { AdminPageHeader } from "./admin-shell";
import { Panel } from "./admin-ui";
import { StatusBadge } from "@/components/orders/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { ArrowLeftIcon, PhoneIcon } from "@/components/ui/icons";
import { Textarea } from "@/components/ui/input";
import { ProductImage } from "@/components/products/product-image";
import { ApiClientError } from "@/lib/http";
import { availableActions, type OrderAction } from "@/lib/orders/status";
import { formatPrice } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";

const ACTION_STYLE: Record<OrderAction, "primary" | "outline" | "danger"> = {
  approve: "primary",
  dispatch: "primary",
  complete: "primary",
  decline: "outline",
  cancel: "danger",
};

export function OrderDetailView({ id }: { id: string }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const { data: order, isLoading, isError, error, refetch } = useOrder(id);
  const mutation = useOrderAction();
  const [pending, setPending] = useState<OrderAction | null>(null);
  const [note, setNote] = useState("");

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <div className="skeleton h-9 w-72 rounded" />
        <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
          <div className="skeleton h-96 rounded-lg" />
          <div className="skeleton h-72 rounded-lg" />
        </div>
      </div>
    );
  }
  if (isError || !order) {
    if (error instanceof ApiClientError && error.code === "NOT_FOUND") {
      return (
        <EmptyState
          title={t("errors.NOT_FOUND")}
          action={
            <Link href="/adminPalmar/orders" className={buttonClasses("outline")}>
              {t("admin.orders.backToOrders")}
            </Link>
          }
        />
      );
    }
    return <ErrorState title={t("common.somethingWrong")} onRetry={() => refetch()} retryLabel={t("common.retry")} />;
  }

  const actions = availableActions(order.status);
  const confirmText = (a: OrderAction) =>
    a === "approve"
      ? t("admin.actions.confirmApprove")
      : a === "decline"
        ? t("admin.actions.confirmDecline")
        : a === "dispatch"
          ? t("admin.actions.confirmDispatch")
          : a === "complete"
            ? t("admin.actions.confirmComplete")
            : order.inventoryDeducted
              ? t("admin.actions.confirmCancelRestore")
              : t("admin.actions.confirmCancel");

  const run = async () => {
    if (!pending) return;
    try {
      const res = await mutation.mutateAsync({ id: order.id, action: pending, note: note.trim() || undefined });
      const key =
        pending === "approve"
          ? "approved"
          : pending === "decline"
            ? "declined"
            : pending === "dispatch"
              ? "dispatched"
              : pending === "complete"
                ? "completed"
                : res.stockChanged
                  ? "canceledRestored"
                  : "canceled";
      toast.success(t(`admin.actions.${key}`));
      setPending(null);
      setNote("");
    } catch (err) {
      const e = err instanceof ApiClientError ? err : null;
      const shortages = (e?.details as { shortages?: { title: string; requested: number; available: number }[] } | undefined)?.shortages;
      toast.error(
        shortages?.length
          ? `${t("errors.INSUFFICIENT_STOCK")} ${shortages.map((s) => t("admin.actions.shortage", s)).join(" · ")}`
          : t(`errors.${e?.code ?? "INTERNAL_ERROR"}`),
      );
      setPending(null);
    }
  };

  return (
    <>
      <Link href="/adminPalmar/orders" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeftIcon size={16} /> {t("admin.orders.backToOrders")}
      </Link>
      <AdminPageHeader
        title={t("admin.orders.details")}
        subtitle={t("admin.orders.placed", { date: formatDateTime(order.createdAt, locale) })}
        actions={
          <span className="inline-flex items-center gap-3">
            <span className="font-mono text-sm" dir="ltr">
              {order.orderNumber}
            </span>
            <StatusBadge status={order.status} />
          </span>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title={t("admin.orders.lineItems")} padded={false}>
            <ul className="divide-y divide-border">
              {order.items.map((item) => (
                <li key={item.id} className="flex gap-4 px-5 py-4">
                  <span className="relative h-20 w-16 shrink-0 overflow-hidden rounded bg-surface-2">
                    <ProductImage src={item.image} alt={item.title} sizes="64px" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex items-start justify-between gap-3">
                      {item.productId ? (
                        <Link href={`/adminPalmar/products/${item.productId}`} className="text-sm font-medium hover:underline">
                          {item.title}
                        </Link>
                      ) : (
                        <span className="text-sm font-medium">{item.title}</span>
                      )}
                      <span className="text-sm tabular-nums">{formatPrice(item.lineTotal, locale)}</span>
                    </div>
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      {item.color && (
                        <span className="inline-flex items-center gap-1.5">
                          {item.colorHex && <span className="size-2.5 rounded-full border border-black/10" style={{ backgroundColor: item.colorHex }} />}
                          {item.color}
                        </span>
                      )}
                      {item.size && <span>{item.size}</span>}
                      <span className="font-mono" dir="ltr">
                        {item.sku}
                      </span>
                    </p>
                    <p className="text-xs text-muted tabular-nums">
                      {t("admin.orders.qty")} {item.quantity} × {formatPrice(item.unitPrice, locale)}
                      {item.originalUnitPrice !== null && (
                        <>
                          {" "}
                          <s className="text-subtle">{formatPrice(item.originalUnitPrice, locale)}</s>{" "}
                          <span className="font-medium text-accent">{t("admin.orders.onSale")}</span>
                        </>
                      )}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex items-baseline justify-between border-t border-border px-5 py-4">
              <span className="text-sm text-muted">{t("admin.orders.subtotal")}</span>
              <span className="font-display text-2xl tabular-nums">{formatPrice(order.subtotal, locale)}</span>
            </div>
          </Panel>

          <Panel title={t("admin.orders.history")}>
            <ol className="relative flex flex-col gap-5 border-s border-border ps-5">
              {order.history.map((h) => (
                <li key={h.id} className="relative">
                  <span className="absolute -start-[1.6rem] top-1.5 size-2.5 rounded-full border-2 border-surface bg-fg" />
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={h.newStatus} />
                    <span className="text-xs text-muted">{formatDateTime(h.createdAt, locale)}</span>
                    <span className="text-xs text-muted">· {h.admin ? t("admin.orders.by", { name: h.admin }) : t("admin.orders.system")}</span>
                  </div>
                  {h.note && <p className="mt-1.5 text-sm text-muted">{h.note}</p>}
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="flex flex-col gap-6 xl:sticky xl:top-24 xl:self-start">
          <Panel title={t("admin.orders.actions")}>
            {actions.length === 0 ? (
              <p className="text-sm text-muted">{t("admin.orders.noActions")}</p>
            ) : (
              <div className="flex flex-col gap-2">
                {actions.map((a) => (
                  <Button key={a} variant={ACTION_STYLE[a]} onClick={() => setPending(a)} className="w-full">
                    {t(`admin.actions.${a}`)}
                  </Button>
                ))}
              </div>
            )}
            <div className="mt-4 flex items-center justify-between border-t border-border pt-4 text-xs">
              <span className="text-muted">{t("admin.orders.inventory")}</span>
              <Badge tone={order.inventoryDeducted ? "info" : "neutral"}>
                {order.inventoryDeducted ? t("admin.orders.inventoryDeducted") : t("admin.orders.inventoryNotDeducted")}
              </Badge>
            </div>
          </Panel>

          <Panel title={t("admin.orders.customerInfo")}>
            <dl className="flex flex-col gap-4 text-sm">
              <div>
                <dt className="text-xs text-muted">{t("admin.orders.name")}</dt>
                <dd className="mt-0.5">{order.customerName}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{t("admin.orders.phone")}</dt>
                <dd className="mt-0.5 flex items-center justify-between gap-2">
                  <span dir="ltr">{order.customerPhone}</span>
                  <a href={`tel:${order.customerPhone}`} className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline">
                    <PhoneIcon size={14} /> {t("admin.orders.call")}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{t("admin.orders.address")}</dt>
                <dd className="mt-0.5 leading-relaxed whitespace-pre-line">{order.customerAddress}</dd>
              </div>
            </dl>
          </Panel>
        </div>
      </div>

      <ConfirmDialog
        open={pending !== null}
        onClose={() => setPending(null)}
        onConfirm={run}
        loading={mutation.isPending}
        tone={pending === "cancel" || pending === "decline" ? "danger" : "primary"}
        title={pending ? t(`admin.actions.${pending}`) : ""}
        description={pending ? confirmText(pending) : undefined}
        confirmLabel={pending ? t(`admin.actions.${pending}`) : undefined}
      >
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-xs text-muted">{t("admin.orders.note")}</span>
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
        </label>
      </ConfirmDialog>
    </>
  );
}
