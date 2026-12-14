"use client";

import Link from "next/link";
import { useCart } from "@/hooks/use-cart";
import { useCartValidation } from "@/hooks/use-cart-validation";
import { useI18n } from "@/providers/i18n-provider";
import { CartLineItem } from "./cart-line-item";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { AlertIcon, ArrowRightIcon, BagIcon } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/spinner";
import { formatPrice } from "@/lib/money";
import { localePath } from "@/lib/i18n/config";
import { useSyncExternalStore } from "react";

const subscribeNoop = () => () => {};

export function CartView() {
  const { t, locale } = useI18n();
  const cart = useCart();
  const validation = useCartValidation();
  // The cart lives in localStorage: render the empty state only after hydration to avoid a flash.
  const hydrated = useSyncExternalStore(subscribeNoop, () => true, () => false);

  if (!hydrated) return <div className="skeleton h-64 rounded-lg" />;

  if (cart.lines.length === 0) {
    return (
      <EmptyState
        icon={<BagIcon />}
        title={t("cart.empty")}
        body={t("cart.emptyBody")}
        action={
          <Link href={localePath(locale, "/shop")} className={buttonClasses("primary")}>
            {t("cart.startShopping")}
          </Link>
        }
      />
    );
  }

  const unavailable = [...validation.byVariant.values()].filter((v) => v.status === "unavailable" || v.status === "out_of_stock");

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_22rem] lg:gap-16">
      <div>
        {validation.blocking && (
          <div role="alert" className="mb-4 flex items-start gap-3 rounded-md border border-warning/30 bg-warning-soft px-4 py-3 text-sm">
            <AlertIcon size={18} className="mt-0.5 shrink-0 text-warning" />
            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span>{t("cart.fixIssues")}</span>
              <button onClick={() => unavailable.forEach((u) => cart.remove(u.variantId))} className="self-start text-sm font-medium underline underline-offset-4">
                {t("cart.removeUnavailable")}
              </button>
            </div>
          </div>
        )}
        <ul className="divide-y divide-border border-y border-border">
          {cart.lines.map((line) => (
            <CartLineItem
              key={line.variantId}
              line={line}
              validation={validation.byVariant.get(line.variantId)}
              onQuantity={(q) => cart.setQuantity(line.variantId, q)}
              onRemove={() => cart.remove(line.variantId)}
            />
          ))}
        </ul>
        <Link href={localePath(locale, "/shop")} className="mt-6 inline-flex items-center gap-2 text-sm text-muted hover:text-fg">
          <ArrowRightIcon size={16} className="rotate-180" />
          {t("cart.continueShopping")}
        </Link>
      </div>

      <aside className="h-fit rounded-lg border border-border bg-surface p-6 lg:sticky lg:top-28">
        <dl className="flex items-baseline justify-between">
          <dt className="text-sm text-muted">{t("cart.subtotal")}</dt>
          <dd className="font-display text-2xl tabular-nums">{formatPrice(validation.verifiedSubtotal, locale)}</dd>
        </dl>
        <p className="mt-2 text-xs text-muted">{t("cart.subtotalNote")}</p>
        <Link
          href={localePath(locale, "/checkout")}
          aria-disabled={validation.blocking}
          className={buttonClasses("primary", "lg", `mt-6 w-full ${validation.blocking ? "pointer-events-none opacity-50" : ""}`)}
        >
          {t("cart.checkout")}
        </Link>
        {validation.isFetching && (
          <p className="mt-3 flex items-center justify-center gap-2 text-xs text-muted">
            <Spinner size={12} /> {t("cart.checking")}
          </p>
        )}
      </aside>
    </div>
  );
}
