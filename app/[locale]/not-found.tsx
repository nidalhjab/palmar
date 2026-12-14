import Link from "next/link";
import { locale as rootLocale } from "next/root-params";
import { getT } from "@/lib/i18n/server";
import { DEFAULT_LOCALE, isLocale, localePath } from "@/lib/i18n/config";
import { buttonClasses } from "@/components/ui/button";

export default async function NotFound() {
  const param = await rootLocale();
  const locale = isLocale(param) ? param : DEFAULT_LOCALE;
  const t = getT(locale);
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-5 px-6 py-24 text-center">
      <p className="font-display text-[clamp(6rem,20vw,12rem)] leading-none font-semibold tracking-[-0.05em] text-brand/15" dir="ltr" aria-hidden>
        404
      </p>
      <h1 className="font-display text-4xl font-medium tracking-tight sm:text-5xl">{t("notFound.title")}</h1>
      <p className="max-w-md text-muted">{t("notFound.body")}</p>
      <Link href={localePath(locale, "/")} className={buttonClasses("primary", "lg", "mt-4")}>
        {t("notFound.home")}
      </Link>
    </main>
  );
}
