"use client";
import { createContext, useContext } from "react";
import type { LocaleCode } from "@/lib/i18n-core";

// The server (app/layout.tsx) hands over only this visitor's language: the chrome
// dictionary (English + their locale on top) and, for Urdu/Arabic, the content map.
type Value = { locale: LocaleCode; dict: Record<string, string>; content: Record<string, string> };
const Ctx = createContext<Value>({ locale: "en", dict: {}, content: {} });

export function I18nProvider({
  locale,
  dict,
  content,
  children,
}: Value & { children: React.ReactNode }) {
  return <Ctx.Provider value={{ locale, dict, content }}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const { locale, dict, content } = useContext(Ctx);
  return {
    locale,
    t: (key: string) => dict[key] ?? key,
    lc: (text: string) => (!text || locale === "en" ? text : content[text] ?? text),
  };
}
