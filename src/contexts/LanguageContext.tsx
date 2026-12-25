import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { Language } from '../types';
import { readPreference, writePreference } from '../utils/preferences';

interface LanguageContextType {
  currentLanguage: Language;
  changeLanguage: (language: Language) => void;
  t: (key: string) => string;
  loading: boolean;
}
const LanguageContext = createContext<LanguageContextType | undefined>(undefined);
// Error pages must stay readable when no dictionary can be loaded.
export const BUILT_IN_TEXTS: Record<string, string> = {
  museumTitle: 'Museum der Stadt Rodenberg',
  artifactNotFound: 'Exponat nicht gefunden',
  exhibitionNotFound: 'Ausstellung nicht gefunden',
  contentNotFound: 'Inhalt nicht gefunden',
  mediaNotFound: 'Medien nicht gefunden',
  backToExhibitions: 'Zurück zu den Ausstellungen',
};

function translationUrl(lang: string): string {
  const base = `/translations/${lang}.json`;
  return import.meta.env.DEV ? base + '?v=' + Date.now() : base;
}

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentLanguage, setCurrentLanguage] = useState<Language>('de');
  const [dictionary, setDictionary] = useState<{ language: Language | null; values: Record<string, string> }>({ language: null, values: {} });
  const [fallbackTranslations, setFallbackTranslations] = useState<Record<string, string>>({});
  const [fallbackLoading, setFallbackLoading] = useState(true);
  const [selectedLoading, setSelectedLoading] = useState(false);

  useEffect(() => {
    // A shared link opens in its own language, without changing what this visitor chose before.
    const wanted = [new URLSearchParams(window.location.search).get('lang'), readPreference('museum-language')]
      .find(language => language && ['de', 'en', 'fr', 'es', 'it', 'nl', 'pl'].includes(language));
    if (wanted) setCurrentLanguage(wanted as Language);
  }, []);

  useEffect(() => {
    let active = true;
    let request = 0;
    let controller: AbortController | undefined;
    const load = async () => {
      const currentRequest = ++request;
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch(translationUrl('de'), { signal: controller.signal });
        if (!response.ok) throw new Error('German dictionary unavailable');
        const data = await response.json();
        if (active && request === currentRequest) setFallbackTranslations(data);
      } catch (error) {
        if (active && request === currentRequest) console.error('Failed to load fallback translations:', error);
      } finally {
        if (active && request === currentRequest) setFallbackLoading(false);
      }
    };
    void load();
    const interval = import.meta.env.DEV ? setInterval(load, 5000) : undefined;
    return () => { active = false; controller?.abort(); if (interval) clearInterval(interval); };
  }, []);

  useEffect(() => {
    document.documentElement.lang = currentLanguage;
    if (currentLanguage === 'de') { setSelectedLoading(false); return; }
    let active = true;
    let request = 0;
    let controller: AbortController | undefined;
    setSelectedLoading(true);
    const load = async () => {
      const currentRequest = ++request;
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch(translationUrl(currentLanguage), { signal: controller.signal });
        if (!response.ok) throw new Error('Selected dictionary unavailable');
        const data = await response.json();
        if (active && request === currentRequest) setDictionary({ language: currentLanguage, values: data });
      } catch (error) {
        if (active && request === currentRequest) {
          setDictionary({ language: currentLanguage, values: {} });
          console.error('Failed to load translations:', error);
        }
      } finally {
        if (active && request === currentRequest) setSelectedLoading(false);
      }
    };
    void load();
    const interval = import.meta.env.DEV ? setInterval(load, 5000) : undefined;
    return () => { active = false; controller?.abort(); if (interval) clearInterval(interval); };
  }, [currentLanguage]);

  const changeLanguage = (language: Language) => {
    setCurrentLanguage(language);
    writePreference('museum-language', language);
    const url = new URL(window.location.href);
    if (url.searchParams.has('lang')) {
      // The visitor's choice now counts, also after a reload.
      url.searchParams.delete('lang');
      window.history.replaceState(window.history.state, '', url);
    }
  };
  const t = useCallback((key: string): string => {
    return (dictionary.language === currentLanguage ? dictionary.values[key] : undefined) || fallbackTranslations[key] || (fallbackLoading ? undefined : BUILT_IN_TEXTS[key]) || key;
  }, [dictionary, currentLanguage, fallbackTranslations, fallbackLoading]);
  return <LanguageContext.Provider value={{ currentLanguage, changeLanguage, t, loading: currentLanguage === 'de' ? fallbackLoading : selectedLoading }}>
    {children}
  </LanguageContext.Provider>;
};
export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (context === undefined) throw new Error('useLanguage must be used within a LanguageProvider');
  return context;
};
