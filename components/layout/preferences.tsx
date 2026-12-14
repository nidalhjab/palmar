"use client";

import { GlobeIcon, MonitorIcon, MoonIcon, SunIcon } from "@/components/ui/icons";
import { Menu } from "@/components/ui/menu";
import { useLocaleSwitch } from "@/hooks/use-locale-switch";
import { useTheme } from "@/hooks/use-theme";
import { useI18n } from "@/providers/i18n-provider";
import { cn } from "@/lib/cn";

export function LanguageMenu() {
  const { t, locale } = useI18n();
  const { switchTo } = useLocaleSwitch();
  return (
    <Menu
      label={t("language.label")}
      trigger={<GlobeIcon />}
      items={[
        { key: "en", label: "English", active: locale === "en", onSelect: () => switchTo("en") },
        { key: "ar", label: "العربية", active: locale === "ar", onSelect: () => switchTo("ar") },
      ]}
    />
  );
}

export function ThemeMenu() {
  const { t } = useI18n();
  const { theme, setTheme } = useTheme();
  return (
    <Menu
      label={t("theme.label")}
      trigger={
        <>
          <SunIcon className="dark:hidden" />
          <MoonIcon className="hidden dark:block" />
        </>
      }
      items={[
        { key: "light", label: t("theme.light"), icon: <SunIcon size={16} />, active: theme === "light", onSelect: () => setTheme("light") },
        { key: "dark", label: t("theme.dark"), icon: <MoonIcon size={16} />, active: theme === "dark", onSelect: () => setTheme("dark") },
        { key: "system", label: t("theme.system"), icon: <MonitorIcon size={16} />, active: theme === "system", onSelect: () => setTheme("system") },
      ]}
    />
  );
}

/** Inline segmented controls, used in the mobile drawer and admin settings. */
export function PreferenceToggles({ className }: { className?: string }) {
  const { t, locale } = useI18n();
  const { switchTo } = useLocaleSwitch();
  const { theme, setTheme } = useTheme();
  const seg = (active: boolean) =>
    cn("flex-1 rounded-sm px-3 py-2 text-sm transition-colors", active ? "bg-surface text-fg shadow-soft" : "text-muted hover:text-fg");
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm text-muted">{t("language.label")}</legend>
        <div className="flex rounded-md bg-surface-2 p-1">
          <button className={seg(locale === "en")} aria-pressed={locale === "en"} onClick={() => switchTo("en")}>
            English
          </button>
          <button className={seg(locale === "ar")} aria-pressed={locale === "ar"} onClick={() => switchTo("ar")}>
            العربية
          </button>
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm text-muted">{t("theme.label")}</legend>
        <div className="flex rounded-md bg-surface-2 p-1">
          {(["light", "dark", "system"] as const).map((v) => (
            <button key={v} className={seg(theme === v)} aria-pressed={theme === v} onClick={() => setTheme(v)}>
              {t(`theme.${v}`)}
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
