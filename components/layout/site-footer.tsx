import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { localePath, type Locale } from "@/lib/i18n/config";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { InstagramIcon } from "@/components/ui/icons";
import { CopyrightYear } from "./copyright-year";

export function SiteFooter({ locale }: { locale: Locale }) {
  const t = getT(locale);
  const link = "w-fit text-sm text-white/65 transition-colors hover:text-white";
  return (
    <footer className="mt-24 overflow-hidden bg-[#1b2547] text-[#eeebe7] dark:bg-[#151b33]">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1.2fr] lg:px-8">
        <div className="flex flex-col gap-4">
          <p className="font-display text-2xl font-medium tracking-[-0.02em]">
            {t("brand.tagline")}.
          </p>
          <p className="max-w-xs text-sm leading-relaxed text-white/65">
            {t("footer.about")}
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="mb-1 font-display text-base font-medium">
            {t("footer.shop")}
          </h2>
          <Link className={link} href={localePath(locale, "/shop")}>
            {t("shop.allProducts")}
          </Link>
          <Link className={link} href={localePath(locale, "/shop/hoodies")}>
            {t("nav.hoodies")}
          </Link>
          <Link className={link} href={localePath(locale, "/shop/pajamas")}>
            {t("nav.pajamas")}
          </Link>
          <Link className={link} href={localePath(locale, "/cart")}>
            {t("nav.cart")}
          </Link>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="mb-1 font-display text-base font-medium">
            {t("footer.orderingTitle")}
          </h2>
          <p className="text-sm leading-relaxed text-white/65">
            {t("footer.orderingBody")}
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="mb-1 font-display text-base font-medium">
            {t("footer.contact")}
          </h2>
          <p className="text-sm leading-relaxed text-white/65">
            {t("footer.contactBody")}
          </p>
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-fit items-center gap-2 text-sm font-medium text-white underline-offset-4 hover:underline"
          >
            <InstagramIcon size={18} />
            <span dir="ltr">{INSTAGRAM_HANDLE}</span>
          </a>
        </div>
      </div>
      {/* Oversized wordmark, cropped by the footer's bottom edge. */}
      <div aria-hidden className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <p
          dir="ltr"
          className="-mb-[0.2em] text-center font-wordmark text-[clamp(5rem,21vw,19rem)] leading-none font-black tracking-[0.02em] text-white/[0.07] uppercase select-none"
        >
          Palmar
        </p>
      </div>
      <div className="relative border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <CopyrightYear template={t("footer.rights")} />
          <span>{t("footer.madeIn")}</span>
        </div>
      </div>
    </footer>
  );
}
