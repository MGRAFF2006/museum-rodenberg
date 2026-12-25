import React, { useState } from 'react';
import { Share2 } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';

/** Shares a page of this site in the language the visitor is reading. */
export const ShareButton: React.FC<{ path: string; title: string }> = ({ path, title }) => {
  const { currentLanguage, t } = useLanguage();
  const [isCopied, setIsCopied] = useState(false);

  const share = async () => {
    const url = new URL(path, window.location.origin);
    url.searchParams.set('lang', currentLanguage);
    if (navigator.share) {
      try {
        await navigator.share({ title, url: url.href });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return; // The visitor changed their mind.
      }
    }
    try {
      await navigator.clipboard.writeText(url.href);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 3000);
    } catch {
      window.prompt(t('copyLink'), url.href);
    }
  };

  return (
    <button onClick={share} className="flex items-center gap-2 py-2 text-primary-600 hover:text-primary-700 transition-colors focus-ring-sm">
      <Share2 className="h-5 w-5" aria-hidden="true" />
      <span aria-live="polite" className="text-body-sm font-medium">{t(isCopied ? 'linkCopied' : 'share')}</span>
    </button>
  );
};
