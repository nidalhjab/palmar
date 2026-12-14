export const THEME_STORAGE_KEY = "palmar-theme";
export type ThemePreference = "light" | "dark" | "system";

/** Runs before paint to apply the saved theme (no flash of the wrong theme). */
export const themeInitScript = `(function(){try{var p=localStorage.getItem('${THEME_STORAGE_KEY}')||'system';var d=p==='dark'||(p==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);var e=document.documentElement;e.classList.toggle('dark',d);e.style.colorScheme=d?'dark':'light';}catch(_){}})();`;
