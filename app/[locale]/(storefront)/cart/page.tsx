import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CartView } from "@/components/storefront/cart-view";
import { getT } from "@/lib/i18n/server";
import { isLocale } from "@/lib/i18n/config";

export async function generateMetadata({ params }: PageProps<"/[locale]/cart">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: getT(locale)("meta.cartTitle"), robots: { index: false, follow: true } };
}

export default async function CartPage({ params }: PageProps<"/[locale]/cart">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getT(locale);
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 md:pt-14 lg:px-8">
      <h1 className="mb-10 font-display text-4xl font-medium tracking-tight sm:text-5xl">{t("cart.title")}</h1>
      <CartView />
    </div>
  );
}
