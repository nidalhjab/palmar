"use client";

import { useForm } from "@tanstack/react-form";
import { useState } from "react";
import { useLogin } from "@/hooks/admin/use-admin-auth";
import { useI18n } from "@/providers/i18n-provider";
import { ApiClientError } from "@/lib/http";
import { fieldError } from "@/lib/form";
import { loginSchema } from "@/schemas/auth";
import { Button } from "@/components/ui/button";
import { FormField, fieldA11y } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { AlertIcon, EyeIcon, EyeOffIcon } from "@/components/ui/icons";

export function LoginForm() {
  const { t } = useI18n();
  const login = useLogin();
  const [error, setError] = useState<string | null>(null);
  const [show, setShow] = useState(false);

  const form = useForm({
    defaultValues: { username: "", password: "" },
    validators: { onSubmit: loginSchema },
    onSubmit: async ({ value }) => {
      setError(null);
      try {
        const { admin } = await login.mutateAsync(value);
        // Full navigation on purpose: drops cached admin data and re-runs the server-side guard.
        window.location.assign(admin.mustChangePassword ? "/adminPalmar/change-password" : "/adminPalmar");
      } catch (err) {
        setError(t(`errors.${err instanceof ApiClientError ? err.code : "INTERNAL_ERROR"}`));
      }
    },
  });
  const submitted = form.state.submissionAttempts > 0;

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
      <form.Field name="username">
        {(field) => {
          const err = fieldError(field.state.meta, t, submitted);
          return (
            <FormField id="username" label={t("admin.login.username")} error={err}>
              <Input
                {...fieldA11y("username", err)}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                dir="ltr"
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
                onBlur={field.handleBlur}
              />
            </FormField>
          );
        }}
      </form.Field>
      <form.Field name="password">
        {(field) => {
          const err = fieldError(field.state.meta, t, submitted);
          return (
            <FormField id="password" label={t("admin.login.password")} error={err}>
              <div className="relative">
                <Input
                  {...fieldA11y("password", err)}
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  dir="ltr"
                  className="pe-11"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  onBlur={field.handleBlur}
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  className="absolute end-1 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded text-muted hover:text-fg"
                  aria-label={show ? t("admin.login.hidePassword") : t("admin.login.showPassword")}
                >
                  {show ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                </button>
              </div>
            </FormField>
          );
        }}
      </form.Field>
      <form.Subscribe selector={(s) => s.isSubmitting}>
        {(submitting) => (
          <Button type="submit" size="lg" className="mt-2 w-full" loading={submitting}>
            {submitting ? t("admin.login.submitting") : t("admin.login.submit")}
          </Button>
        )}
      </form.Subscribe>
    </form>
  );
}
