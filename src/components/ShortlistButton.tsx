import React from 'react';
import { Bookmark } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import { toggleShortlisted, useShortlist } from '../utils/shortlist';

export const ShortlistButton: React.FC<{ id: string }> = ({ id }) => {
  const { t } = useLanguage();
  const isSaved = useShortlist().includes(id);
  return (
    <button
      onClick={() => toggleShortlisted(id)}
      aria-pressed={isSaved}
      className="flex items-center gap-2 py-2 text-primary-600 hover:text-primary-700 transition-colors focus-ring-sm"
    >
      <Bookmark className={`h-5 w-5 ${isSaved ? 'fill-current' : ''}`} aria-hidden="true" />
      <span className="text-body-sm font-medium">{t('remember')}</span>
    </button>
  );
};
