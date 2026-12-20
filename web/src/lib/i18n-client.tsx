"use client";

import { createContext, useContext } from "react";
import { dictionaries, type Lang } from "./dict";

const LangContext = createContext<Lang>("vi");

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export function useT() {
  const lang = useContext(LangContext);
  return { lang, t: dictionaries[lang] };
}
