"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { useState, useSyncExternalStore } from "react";
import { useCart } from "@/hooks/use-cart";
import { useCartValidation } from "@/hooks/use-cart-validation";
import { useI18n } from "@/providers/i18n-provider";
import { storefrontApi } from "@/services/storefront-api";
import { ApiClientError } from "@/lib/http";
import { fieldError } from "@/lib/form";
import { formatPrice } from "@/lib/money";
import { localePath } from "@/lib/i18n/config";
import { customerAddressSchema, customerNameSchema, customerPhoneSchema } from "@/schemas/order";
import { CartLineItem } from "./cart-line-item";
import { Button, buttonClasses } from "@/components/ui/button";
import { FormField, fieldA11y } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { AlertIcon, BagIcon } from "@/components/ui/icons";

const KEY_STORAGE = "palmar-checkout-key";

/** One idempotency key per checkout attempt, kept across retries/refreshes until the order succeeds. */
function getIdempotencyKey() {
  let key = sessionStorage.getItem(KEY_STORAGE);
  if (!key) {
    key = crypto.randomUUID();
    sessionStorage.setItem(KEY_STORAGE, key);
  }
  return key;
}

const subscribeNoop = () => () => {};

export function CheckoutView() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const cart = useCart();
  const validation = useCartValidation();
  const hydrated = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: storefrontApi.submitOrder,
    onSuccess: ({ orderNumber }) => {
      sessionStorage.removeItem(KEY_STORAGE);
      router.replace(localePath(locale, `/order-confirmation/${orderNumber}`));
      cart.clear();
    },
    onError: (err) => {
      const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
      setSubmitError(code === "INSUFFICIENT_STOCK" || code === "PRODUCT_UNAVAILABLE" ? t("checkout.stockChanged") : t(`errors.${code}`));
      if (code === "INSUFFICIENT_STOCK" || code === "PRODUCT_UNAVAILABLE") validation.refetch();
    },
  });

  const form = useForm({
    defaultValues: { customerName: "", customerPhone: "", customerAddress: "" },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      // Re-check availability right before submitting; the server re-validates everything again.
      const fresh = await validation.refetch();
      if (fresh.data?.some((v) => v.status !== "ok")) {
        setSubmitError(t("checkout.stockChanged"));
        return;
      }
      await submit.mutateAsync({
        ...value,
        items: cart.lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
        idempotencyKey: getIdempotencyKey(),
        locale,
      }).catch(() => undefined);
    },
  });

  if (!hydrated) return <div className="skeleton h-96 rounded-lg" />;

  if (cart.lines.length === 0 && !submit.isSuccess) {
    return (
      <EmptyState
        icon={<BagIcon />}
        title={t("cart.empty")}
        body={t("checkout.emptyCart")}
        action={
          <Link href={localePath(locale, "/shop")} className={buttonClasses("primary")}>
            {t("cart.startShopping")}
          </Link>
        }
      />
    );
  }

  const submitted = form.state.submissionAttempts > 0;

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
      className="grid gap-10 lg:grid-cols-[1fr_26rem] lg:gap-16"
    >
      <section className="flex flex-col gap-6">
        <h2 className="font-display text-2xl font-medium">{t("checkout.details")}</h2>

        <form.Field name="customerName" validators={{ onBlur: customerNameSchema, onSubmit: customerNameSchema }}>
          {(field) => {
            const err = fieldError(field.state.meta, t, submitted);
            return (
              <FormField id="customerName" label={t("checkout.fullName")} error={err}>
                <Input
                  {...fieldA11y("customerName", err)}
                  name="customerName"
                  autoComplete="name"
                  placeholder={t("checkout.fullNamePlaceholder")}
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  onBlur={field.handleBlur}
                />
              </FormField>
            );
          }}
        </form.Field>

        <form.Field name="customerPhone" validators={{ onBlur: customerPhoneSchema, onSubmit: customerPhoneSchema }}>
          {(field) => {
            const err = fieldError(field.state.meta, t, submitted);
            return (
              <FormField id="customerPhone" label={t("checkout.phone")} hint={t("checkout.phoneHint")} error={err}>
                <Input
                  {...fieldA11y("customerPhone", err, true)}
                  name="customerPhone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  dir="ltr"
                  maxLength={10}
                  placeholder={t("checkout.phonePlaceholder")}
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  onBlur={field.handleBlur}
                  className="text-start rtl:text-end"
                />
              </FormField>
            );
          }}
        </form.Field>

        <form.Field name="customerAddress" validators={{ onBlur: customerAddressSchema, onSubmit: customerAddressSchema }}>
          {(field) => {
            const err = fieldError(field.state.meta, t, submitted);
            return (
              <FormField id="customerAddress" label={t("checkout.address")} error={err}>
                <Textarea
                  {...fieldA11y("customerAddress", err)}
                  name="customerAddress"
                  autoComplete="street-address"
                  rows={3}
                  placeholder={t("checkout.addressPlaceholder")}
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  onBlur={field.handleBlur}
                />
              </FormField>
            );
          }}
        </form.Field>

        <p className="rounded-md bg-surface-2 px-4 py-3 text-sm leading-relaxed text-muted">{t("checkout.requestNote")}</p>
      </section>

      <aside className="h-fit rounded-lg border border-border bg-surface p-6 lg:sticky lg:top-28">
        <h2 className="font-display text-xl font-medium">{t("checkout.summary")}</h2>
        <p className="mt-1 text-xs text-muted">{t("checkout.review")}</p>
        <ul className="mt-4 max-h-[26rem] divide-y divide-border overflow-y-auto border-y border-border">
          {cart.lines.map((line) => (
            <CartLineItem key={line.variantId} line={line} validation={validation.byVariant.get(line.variantId)} compact />
          ))}
        </ul>
        <dl className="mt-4 flex items-baseline justify-between">
          <dt className="text-sm text-muted">{t("cart.subtotal")}</dt>
          <dd className="font-display text-2xl tabular-nums">{formatPrice(validation.verifiedSubtotal, locale)}</dd>
        </dl>

        {(submitError || validation.blocking) && (
          <div role="alert" className="mt-4 flex items-start gap-2 rounded-md border border-danger/30 bg-danger-soft px-3 py-2.5 text-sm text-fg">
            <AlertIcon size={16} className="mt-0.5 shrink-0 text-danger" />
            <span>
              {submitError ?? t("cart.fixIssues")}{" "}
              <Link href={localePath(locale, "/cart")} className="font-medium underline underline-offset-4">
                {t("cart.title")}
              </Link>
            </span>
          </div>
        )}

        <form.Subscribe selector={(s) => s.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" size="lg" className="mt-6 w-full" loading={isSubmitting || submit.isPending} disabled={validation.blocking || submit.isSuccess}>
              {isSubmitting || submit.isPending ? t("checkout.submitting") : t("checkout.submit")}
            </Button>
          )}
        </form.Subscribe>
      </aside>
    </form>
  );
}
