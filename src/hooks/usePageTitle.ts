import { useEffect } from 'react';
import { useLanguage } from './useLanguage';

/** Name the browser tab, history entry and screen-reader page after its content. */
export function usePageTitle(title?: string) {
  const { t } = useLanguage();
  const museum = t('museumTitle');
  useEffect(() => {
    // Keep the title from index.html until the dictionary has loaded.
    if (museum === 'museumTitle') return;
    document.title = title ? `${title} – ${museum}` : museum;
  }, [title, museum]);
}
