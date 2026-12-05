"use client";

import { createContext, useContext, useMemo } from "react";
import { DEFAULT_LANG, makeT, type Lang, type TFn } from "./shared";
import { EN } from "./en";

const LangContext = createContext<Lang>(DEFAULT_LANG);

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export function useLang(): Lang {
  return useContext(LangContext);
}

// Client components: `const t = useT();`
export function useT(): TFn {
  const lang = useLang();
  return useMemo(() => makeT(lang, EN), [lang]);
}
