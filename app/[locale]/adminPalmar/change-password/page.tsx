import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentAdmin } from "@/server/auth/current";
import { getT } from "@/lib/i18n/server";
import { isLocale } from "@/lib/i18n/config";
import { AuthFrame } from "@/components/admin/auth-frame";
import { ChangePasswordForm } from "@/components/admin/change-password-form";

export async function generateMetadata({ params }: PageProps<"/[locale]/adminPalmar/change-password">): Promise<Metadata> {
  const { locale } = await params;
  return { title: getT(isLocale(locale) ? locale : "en")("admin.changePassword.title") };
}

async function RequireSession() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/adminPalmar/login");
  return null;
}

export default async function ChangePasswordPage({ params }: PageProps<"/[locale]/adminPalmar/change-password">) {
  const { locale } = await params;
  const t = getT(isLocale(locale) ? locale : "en");
  return (
    <AuthFrame tagline={t("brand.tagline")}>
      <Suspense>
        <RequireSession />
      </Suspense>
      <div className="mb-8 flex flex-col gap-2">
        <h1 className="font-display text-3xl font-light tracking-tight">{t("admin.changePassword.title")}</h1>
        <p className="text-sm text-muted">{t("admin.changePassword.requiredNotice")}</p>
      </div>
      <ChangePasswordForm />
    </AuthFrame>
  );
}
