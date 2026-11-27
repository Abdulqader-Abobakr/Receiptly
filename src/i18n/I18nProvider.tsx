import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Lang } from '@/types';
import { interpolate, translations, type TranslationKey } from './translations';

const STORAGE_KEY = 'receiptly.lang';

export type TFunction = (key: TranslationKey, params?: Record<string, string | number>) => string;

interface I18nContextValue {
  lang: Lang;
  dir: 'rtl' | 'ltr';
  locale: string;
  setLang: (l: Lang) => void;
  toggleLang: () => void;
  t: TFunction;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const localeFor = (lang: Lang) => (lang === 'ar' ? 'ar-u-nu-latn' : 'en-US');

export const makeT =
  (lang: Lang): TFunction =>
  (key, params) =>
    interpolate(translations[lang][key] ?? translations.en[key] ?? key, params);

function readInitialLang(): Lang {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === 'ar' || v === 'en') return v;
  } catch {
    /* ignore */
  }
  return 'ar';
}

export function I18nProvider({ children, initialLang }: { children: ReactNode; initialLang?: Lang }) {
  const [lang, setLangState] = useState<Lang>(initialLang ?? readInitialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* ignore */
    }
  }, [lang]);

  const setLang = useCallback((l: Lang) => setLangState(l), []);
  const toggleLang = useCallback(() => setLangState((l) => (l === 'ar' ? 'en' : 'ar')), []);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      dir: lang === 'ar' ? 'rtl' : 'ltr',
      locale: localeFor(lang),
      setLang,
      toggleLang,
      t: makeT(lang),
    }),
    [lang, setLang, toggleLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
