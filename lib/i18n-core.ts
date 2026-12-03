// Client-safe i18n basics: locale list, cookie name and helpers. No dictionaries
// here — the dictionaries live in lib/i18n.ts (server) and each visitor's browser
// gets only its own language through I18nProvider (2026-12-04: the full 6-language
// dictionary + Urdu/Arabic content map were ~180 KB gzipped of every page's JS).

export type LocaleCode = "en" | "ur" | "de" | "ar" | "ru" | "id";

export interface Locale {
  code: LocaleCode;
  label: string; // English name
  native: string; // endonym shown in the switcher
  flag: string; // emoji flag
  rtl: boolean;
}

// Only fully-translated locales are exposed in the switcher. German/Russian/
// Indonesian are kept (commented) for easy re-enable once their content lands.
export const LOCALES: Locale[] = [
  { code: "en", label: "English", native: "English", flag: "🇬🇧", rtl: false },
  { code: "ur", label: "Urdu", native: "اردو", flag: "🇵🇰", rtl: true },
  { code: "ar", label: "Arabic", native: "العربية", flag: "🇸🇦", rtl: true },
  // { code: "de", label: "German", native: "Deutsch", flag: "🇩🇪", rtl: false },
  // { code: "ru", label: "Russian", native: "Русский", flag: "🇷🇺", rtl: false },
  // { code: "id", label: "Indonesian", native: "Bahasa Indonesia", flag: "🇮🇩", rtl: false },
];

export const DEFAULT_LOCALE: LocaleCode = "en";
export const LOCALE_COOKIE = "locale";

export function isLocale(x: string | undefined): x is LocaleCode {
  return Boolean(x) && LOCALES.some((l) => l.code === x);
}
export function localeMeta(code: LocaleCode): Locale {
  return LOCALES.find((l) => l.code === code) || LOCALES[0];
}
export function isRtl(code: LocaleCode): boolean {
  return localeMeta(code).rtl;
}
