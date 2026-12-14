import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Bricolage_Grotesque, DM_Sans, Nunito, Readex_Pro } from "next/font/google";
import "../globals.css";
import { AppProviders } from "@/providers/app-providers";
import { LOCALES, dirOf, isLocale } from "@/lib/i18n/config";
import { getDictionary, getT } from "@/lib/i18n/server";
import { themeInitScript } from "@/lib/theme";
import { SITE_URL } from "@/lib/site";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display-latin", weight: ["300", "400", "500", "600", "700"], display: "swap" });
/** Rounded geometric heavy weight, close to the PALMAR wordmark on the brand's packaging and posts. */
const wordmark = Nunito({ subsets: ["latin"], variable: "--font-wordmark-latin", weight: ["800", "900"], display: "swap" });
const body = DM_Sans({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const arabic = Readex_Pro({ subsets: ["arabic"], variable: "--font-arabic", weight: ["300", "400", "500", "600"], display: "swap" });

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getT(locale);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: t("meta.homeTitle"), template: `%s · ${t("brand.name")}` },
    description: t("meta.homeDescription"),
    applicationName: "Palmar",
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e7e2dd" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1326" },
  ],
};

export default async function RootLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <html
      lang={locale}
      dir={dirOf(locale)}
      className={`${display.variable} ${body.variable} ${wordmark.variable} ${arabic.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <AppProviders locale={locale} dictionary={getDictionary(locale)}>
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
