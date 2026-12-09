import React, { createContext, useContext, useEffect, useState } from 'react';

export type AppLanguage = 'id' | 'en';

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  toggleLang: () => void;
}

const STORAGE_KEY = 'bmp_lang';

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'id',
  setLang: () => undefined,
  toggleLang: () => undefined,
});

function readInitialLanguage(): AppLanguage {
  try {
    const params = new URLSearchParams(window.location.search);
    const queryLang = params.get('lang')?.trim().toLowerCase();
    if (queryLang === 'en' || queryLang === 'id') {
      return queryLang;
    }
  } catch {
    // Ignore URL parsing errors
  }

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'id') {
      return saved;
    }
  } catch {
    // Ignore storage access errors in private iframes
  }

  try {
    const browserLangs =
      Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : [navigator.language || ''];
    const primary = String(browserLangs[0] || '').toLowerCase();
    if (primary) {
      return primary.startsWith('id') || primary.startsWith('ms') ? 'id' : 'en';
    }
  } catch {
    // Ignore navigator access errors
  }

  return 'id';
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(readInitialLanguage);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage access errors
    }
    document.documentElement.lang = lang === 'en' ? 'en' : 'id';
  }, [lang]);

  const setLang = (next: AppLanguage) => {
    setLangState(next);
  };

  const toggleLang = () => {
    setLangState((prev) => (prev === 'id' ? 'en' : 'id'));
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
