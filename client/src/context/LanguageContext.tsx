import { createContext, useCallback, useContext, useEffect, useState, useMemo, type ReactNode } from 'react';
import {
  DEFAULT_INTERFACE_LOCALE,
  isPublicInterfaceLocale,
  nextPublicInterfaceLocale,
  type PublicInterfaceLocale,
} from '../i18n/locales';

export type AppLanguage = PublicInterfaceLocale;

interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  toggleLanguage: () => void;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);
const STORAGE_KEY = 'cempai_lang';

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (isPublicInterfaceLocale(saved)) return saved;
    } catch {
      // Storage may be unavailable in this browser session.
    }
    return DEFAULT_INTERFACE_LOCALE;
  });

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((lang: AppLanguage) => {
    if (!isPublicInterfaceLocale(lang)) return;
    setLanguageState(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // The selected locale still applies for this session.
    }
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(nextPublicInterfaceLocale(language));
  }, [language, setLanguage]);

  const value = useMemo(
    () => ({ language, setLanguage, toggleLanguage }),
    [language, setLanguage, toggleLanguage]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
