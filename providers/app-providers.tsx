"use client";

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { I18nProvider } from "./i18n-provider";
import { ToastProvider } from "./toast-provider";
import { ApiClientError } from "@/lib/http";
import type { Dictionary } from "@/lib/i18n/translate";
import type { Locale } from "@/lib/i18n/config";

/** Sends admins back to sign-in (or to the password change) when the API says the session is no longer valid. */
function handleAuthError(error: unknown) {
  if (typeof window === "undefined" || !(error instanceof ApiClientError)) return;
  if (!window.location.pathname.startsWith("/adminPalmar")) return;
  // Full navigation on purpose: drops cached admin data and re-runs the server-side guard.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  if (error.code === "UNAUTHORIZED") window.location.assign("/adminPalmar/login");
  // Full navigation on purpose: drops cached admin data and re-runs the server-side guard.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  if (error.code === "PASSWORD_CHANGE_REQUIRED") window.location.assign("/adminPalmar/change-password");
}

export function AppProviders({ locale, dictionary, children }: { locale: Locale; dictionary: Dictionary; children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({ onError: handleAuthError }),
        mutationCache: new MutationCache({ onError: handleAuthError }),
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            gcTime: 5 * 60_000,
            refetchOnWindowFocus: false,
            retry: (count, err) => !(err instanceof ApiClientError && err.status >= 400 && err.status < 500) && count < 2,
          },
          mutations: { retry: false },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <I18nProvider locale={locale} dictionary={dictionary}>
        <ToastProvider>{children}</ToastProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}
