import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type AppLanguage = 'ta' | 'en';

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => Promise<void>;
  toggleLang: () => Promise<void>;
  t: (ta: string, en: string) => string;
}

const STORAGE_KEY = '@csim_lang';

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'ta',
  setLang: async () => {},
  toggleLang: async () => {},
  t: (ta) => ta,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>('ta');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((val) => {
        if (val === 'ta' || val === 'en') setLangState(val);
      })
      .catch(() => {});
  }, []);

  const setLang = async (next: AppLanguage) => {
    setLangState(next);
    await AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  };

  const toggleLang = async () => {
    await setLang(lang === 'ta' ? 'en' : 'ta');
  };

  const t = (ta: string, en: string) => (lang === 'ta' ? ta : en);

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
