import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckoutView } from "@/components/storefront/checkout-view";
import { getT } from "@/lib/i18n/server";
import { isLocale } from "@/lib/i18n/config";

export async function generateMetadata({ params }: PageProps<"/[locale]/checkout">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: getT(locale)("meta.checkoutTitle"), robots: { index: false, follow: false } };
}

export default async function CheckoutPage({ params }: PageProps<"/[locale]/checkout">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getT(locale);
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 md:pt-14 lg:px-8">
      <header className="mb-10 flex flex-col gap-2">
        <h1 className="font-display text-4xl font-medium tracking-tight sm:text-5xl">{t("checkout.title")}</h1>
        <p className="text-muted">{t("checkout.subtitle")}</p>
      </header>
      <CheckoutView />
    </div>
  );
}
