"use client";

import { useForm } from "@tanstack/react-form";
import { useState } from "react";
import { useChangePassword } from "@/hooks/admin/use-admin-auth";
import { useI18n } from "@/providers/i18n-provider";
import { useToast } from "@/providers/toast-provider";
import { ApiClientError } from "@/lib/http";
import { fieldError } from "@/lib/form";
import { changePasswordSchema } from "@/schemas/auth";
import { Button } from "@/components/ui/button";
import { FormField, fieldA11y } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { AlertIcon } from "@/components/ui/icons";

export function ChangePasswordForm({ onDone }: { onDone?: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const change = useChangePassword();
  const [error, setError] = useState<string | null>(null);

  const form = useForm({
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
    validators: { onSubmit: changePasswordSchema },
    onSubmit: async ({ value, formApi }) => {
      setError(null);
      try {
        await change.mutateAsync(value);
        toast.success(t("admin.changePassword.success"));
        formApi.reset();
        if (onDone) onDone();
        // Full navigation on purpose: drops cached admin data and re-runs the server-side guard.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        else window.location.assign("/adminPalmar");
      } catch (err) {
        setError(t(`errors.${err instanceof ApiClientError ? err.code : "INTERNAL_ERROR"}`));
      }
    },
  });
  const submitted = form.state.submissionAttempts > 0;

  const fields = [
    { name: "currentPassword", label: t("admin.changePassword.current"), autoComplete: "current-password" },
    { name: "newPassword", label: t("admin.changePassword.new"), autoComplete: "new-password", hint: t("admin.changePassword.rules") },
    { name: "confirmPassword", label: t("admin.changePassword.confirm"), autoComplete: "new-password" },
  ] as const;

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
      className="flex flex-col gap-5"
    >
      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger-soft px-3 py-2.5 text-sm">
          <AlertIcon size={16} className="mt-0.5 shrink-0 text-danger" />
          {error}
        </div>
      )}
      {fields.map((f) => (
        <form.Field key={f.name} name={f.name}>
          {(field) => {
            const err = fieldError(field.state.meta, t, submitted);
            return (
              <FormField id={f.name} label={f.label} error={err} hint={"hint" in f ? f.hint : undefined}>
                <Input
                  {...fieldA11y(f.name, err, "hint" in f)}
                  type="password"
                  dir="ltr"
                  autoComplete={f.autoComplete}
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  onBlur={field.handleBlur}
                />
              </FormField>
            );
          }}
        </form.Field>
      ))}
      <form.Subscribe selector={(s) => s.isSubmitting}>
        {(submitting) => (
          <Button type="submit" size="lg" className="mt-2 w-full" loading={submitting}>
            {t("admin.changePassword.submit")}
          </Button>
        )}
      </form.Subscribe>
    </form>
  );
}
