"use client";

import { ErrorState } from "@/components/ui/empty-state";
import { useI18n } from "@/providers/i18n-provider";

export default function StorefrontError({ retry }: { error: Error; retry: () => void }) {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-2xl px-4 py-24">
      <ErrorState title={t("common.somethingWrong")} body={t("common.somethingWrongBody")} onRetry={retry} retryLabel={t("common.retry")} />
    </div>
  );
}
