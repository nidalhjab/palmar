"use client";

import { useAdminMe } from "@/hooks/admin/use-admin-auth";
import { useI18n } from "@/providers/i18n-provider";
import { AdminPageHeader } from "./admin-shell";
import { Panel } from "./admin-ui";
import { ChangePasswordForm } from "./change-password-form";
import { PreferenceToggles } from "@/components/layout/preferences";

export function SettingsView() {
  const { t } = useI18n();
  const me = useAdminMe();
  return (
    <>
      <AdminPageHeader title={t("admin.settings.title")} subtitle={t("admin.settings.subtitle")} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title={t("admin.changePassword.title")}>
          <div className="max-w-sm">
            <p className="mb-5 text-sm text-muted">
              {t("admin.settings.username")}: <span className="font-medium text-fg" dir="ltr">{me.data?.username ?? "…"}</span>
            </p>
            <ChangePasswordForm onDone={() => undefined} />
          </div>
        </Panel>
        <div className="flex flex-col gap-6">
          <Panel title={t("admin.settings.preferences")}>
            <p className="mb-4 text-sm text-muted">{t("admin.settings.preferencesHint")}</p>
            <PreferenceToggles />
          </Panel>
          <Panel title={t("admin.settings.storage")}>
            <p className="text-sm text-muted">{t("admin.settings.storageHint")}</p>
          </Panel>
        </div>
      </div>
    </>
  );
}
