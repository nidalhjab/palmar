"use client";

import { LanguageMenu, ThemeMenu } from "@/components/layout/preferences";

export function PreferenceBar() {
  return (
    <div className="flex items-center gap-0.5">
      <LanguageMenu />
      <ThemeMenu />
    </div>
  );
}
