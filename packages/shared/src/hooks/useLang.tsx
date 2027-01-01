import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import en from '@shared/locales/en.json';
import mr from '@shared/locales/mr.json';

export type Lang = 'en' | 'mr';
export type Key = keyof typeof en;
const FILES: Record<Lang, Record<string, string>> = { en, mr };

interface LangContextType { lang: Lang; setLang: (l: Lang) => void; t: (key: Key, vars?: Record<string, string | number>) => string }
const LangContext = createContext<LangContextType | undefined>(undefined);

export function say(lang: Lang, key: Key, vars?: Record<string, string | number>) {
  const text = FILES[lang][key] ?? en[key] ?? key;
  return vars ? text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? '')) : text;
}
// Shows one part in a chosen language, for example a website preview, without changing the language of the portal.
export function FixedLang({ lang, setLang, children }: { lang: Lang; setLang: (l: Lang) => void; children: ReactNode }) {
  const t = useCallback((key: Key, vars?: Record<string, string | number>) => say(lang, key, vars), [lang]);
  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem('lang') === 'mr' ? 'mr' : 'en'));
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const setLang = (l: Lang) => { setLangState(l); localStorage.setItem('lang', l); };
  const t = useCallback((key: Key, vars?: Record<string, string | number>) => say(lang, key, vars), [lang]);
  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

export function useLang() {
  const c = useContext(LangContext);
  if (!c) throw new Error('useLang must be used within a LangProvider');
  return c;
}
