import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentAdmin } from "@/server/auth/current";
import { getT } from "@/lib/i18n/server";
import { isLocale } from "@/lib/i18n/config";
import { AuthFrame } from "@/components/admin/auth-frame";
import { LoginForm } from "@/components/admin/login-form";

export async function generateMetadata({ params }: PageProps<"/[locale]/adminPalmar/login">): Promise<Metadata> {
  const { locale } = await params;
  return { title: getT(isLocale(locale) ? locale : "en")("admin.login.title") };
}

/** Already signed in? Skip the form. */
async function RedirectIfSignedIn() {
  const admin = await getCurrentAdmin();
  if (admin) redirect(admin.mustChangePassword ? "/adminPalmar/change-password" : "/adminPalmar");
  return null;
}

export default async function LoginPage({ params }: PageProps<"/[locale]/adminPalmar/login">) {
  const { locale } = await params;
  const t = getT(isLocale(locale) ? locale : "en");
  return (
    <AuthFrame tagline={t("brand.tagline")}>
      <Suspense>
        <RedirectIfSignedIn />
      </Suspense>
      <div className="mb-8 flex flex-col gap-2">
        <p className="font-display text-sm tracking-[0.35em] text-muted uppercase lg:hidden" dir="ltr">
          Palmar
        </p>
        <h1 className="font-display text-3xl font-light tracking-tight">{t("admin.login.title")}</h1>
        <p className="text-sm text-muted">{t("admin.login.subtitle")}</p>
      </div>
      <LoginForm />
    </AuthFrame>
  );
}
