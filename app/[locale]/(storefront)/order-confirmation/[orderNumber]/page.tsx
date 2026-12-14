import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { getOrderConfirmation } from "@/server/services/order.service";
import { getT } from "@/lib/i18n/server";
import { isLocale, localePath, type Locale } from "@/lib/i18n/config";
import { formatPrice } from "@/lib/money";
import { buttonClasses } from "@/components/ui/button";
import { CheckIcon } from "@/components/ui/icons";
import { locale as rootLocale } from "next/root-params";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  if (!isLocale(locale)) return {};
  return { title: getT(locale)("meta.confirmationTitle"), robots: { index: false, follow: false } };
}

export default async function ConfirmationPage({ params }: PageProps<"/[locale]/order-confirmation/[orderNumber]">) {
  // The locale is a root param (known at build time); the order number is only read inside Suspense below.
  const locale = await rootLocale();
  if (!isLocale(locale)) notFound();
  const t = getT(locale);
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 pt-14 text-center sm:px-6 md:pt-24">
      <span className="reveal flex size-14 items-center justify-center rounded-full bg-success-soft text-success">
        <CheckIcon size={26} />
      </span>
      <h1 className="reveal mt-6 font-display text-3xl font-medium tracking-tight text-balance sm:text-4xl" style={{ "--delay": "80ms" } as React.CSSProperties}>
        {t("confirmation.title")}
      </h1>
      <p className="reveal mt-4 leading-relaxed text-muted" style={{ "--delay": "140ms" } as React.CSSProperties}>
        {t("confirmation.body")}
      </p>
      <Suspense fallback={<div className="skeleton mt-10 h-44 w-full rounded-lg" />}>
        <OrderSummary locale={locale} params={params} />
      </Suspense>
      <Link href={localePath(locale, "/shop")} className={buttonClasses("primary", "lg", "mt-10")}>
        {t("confirmation.keepShopping")}
      </Link>
    </div>
  );
}

async function OrderSummary({ locale, params }: { locale: Locale; params: Promise<{ orderNumber: string }> }) {
  await connection();
  const { orderNumber } = await params;
  const order = await getOrderConfirmation(decodeURIComponent(orderNumber));
  if (!order) notFound();
  const t = getT(locale);
  return (
    <div className="reveal mt-10 w-full rounded-lg border border-border bg-surface p-6 text-start">
      <dl className="grid grid-cols-2 gap-y-4 text-sm">
        <dt className="text-muted">{t("confirmation.reference")}</dt>
        <dd className="text-end font-mono text-base font-medium tracking-wide" dir="ltr">
          {order.orderNumber}
        </dd>
        <dt className="text-muted">{t("confirmation.status")}</dt>
        <dd className="text-end">{t(`status.${order.status}`)}</dd>
        <dt className="text-muted">{t("confirmation.items")}</dt>
        <dd className="text-end">{t("common.items", { count: order.itemCount })}</dd>
        <dt className="text-muted">{t("confirmation.subtotal")}</dt>
        <dd className="text-end tabular-nums">{formatPrice(order.subtotal, locale)}</dd>
      </dl>
      <p className="mt-5 border-t border-border pt-4 text-xs text-muted">{t("confirmation.saveReference")}</p>
    </div>
  );
}
