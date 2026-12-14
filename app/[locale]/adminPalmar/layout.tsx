import type { Metadata } from "next";
import { isLocale } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata({ params }: LayoutProps<"/[locale]/adminPalmar">): Promise<Metadata> {
  const { locale } = await params;
  const t = getT(isLocale(locale) ? locale : "en");
  return { title: { default: t("meta.adminTitle"), template: `%s · ${t("meta.adminTitle")}` }, robots: { index: false, follow: false, nocache: true } };
}

export default function AdminRootLayout({ children }: LayoutProps<"/[locale]/adminPalmar">) {
  return <div className="flex min-h-dvh flex-col bg-bg">{children}</div>;
}
