import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { TRANSLATIONS, normalizeLanguage } from '../translations';
import type { TranslationDictionary } from '../translations/types';
import type { LanguageCode } from '../types/database';

interface LanguageContextValue {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: TranslationDictionary;
}

const STORAGE_KEY = 'project_conqueror_language';
const EXPLICIT_CHOICE_KEY = 'project_conqueror_language_selected';

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    try {
      return normalizeLanguage(window.localStorage.getItem(STORAGE_KEY));
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Ignore storage errors
    }
  }, [language]);

  const setLanguage = useCallback((lang: LanguageCode) => {
    const nextLanguage = normalizeLanguage(lang);
    setLanguageState(nextLanguage);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextLanguage);
      window.localStorage.setItem(EXPLICIT_CHOICE_KEY, 'true');
    } catch {
      // Keep the in-memory selection if browser storage is unavailable.
    }
  }, []);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t: TRANSLATIONS[language] }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }
  return ctx;
}
