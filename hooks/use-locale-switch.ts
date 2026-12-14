"use client";

import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";
import { LOCALE_COOKIE, localePath, stripLocale, type Locale } from "@/lib/i18n/config";

/** Switches language: persists the choice in a cookie and navigates to the localized URL. */
export function useLocaleSwitch() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const switchTo = useCallback(
    (locale: Locale) => {
      document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
      // Read the path at click time: subscribing with usePathname() would make every page header request-time data.
      const base = stripLocale(window.location.pathname);
      if (base.startsWith("/adminPalmar")) {
        // The admin URL has no locale prefix: reload so the server renders with the new cookie (and direction).
        window.location.reload();
        return;
      }
      // Read the query string at click time (avoids suspending the header on useSearchParams).
      const qs = window.location.search;
      startTransition(() => router.push(`${localePath(locale, base)}${qs}`));
    },
    [router],
  );
  return { switchTo, pending };
}
