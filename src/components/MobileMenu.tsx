import React, { useEffect } from 'react';
import { X, Home, BookOpen } from 'lucide-react';
import type { Exhibition } from '../types';
import { useLanguage } from '../hooks/useLanguage';
import { useDialog } from '../hooks/useDialog';
import { fieldLanguage } from '../utils/translationUtils';

interface MobileMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onHomeClick: () => void;
  exhibitions: Exhibition[];
  onExhibitionClick: (id: string) => void;
}

export const MobileMenu: React.FC<MobileMenuProps> = ({
  isOpen,
  onClose,
  onHomeClick,
  exhibitions,
  onExhibitionClick,
}) => {
  const { currentLanguage, t } = useLanguage();
  const dialogRef = useDialog<HTMLDivElement>(isOpen, onClose);
  // The wide layout hides the menu; close it so that it does not keep the focus.
  useEffect(() => {
    if (!isOpen) return;
    const closeWhenWide = () => { if (window.innerWidth >= 768) onClose(); };
    window.addEventListener('resize', closeWhenWide);
    return () => window.removeEventListener('resize', closeWhenWide);
  }, [isOpen, onClose]);
  if (!isOpen) return null;

  const handleExhibitionClick = (id: string) => {
    onExhibitionClick(id);
    onClose();
  };

  const handleHomeClick = () => {
    onHomeClick();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 md:hidden">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black bg-opacity-50" onClick={onClose} />
      
      {/* Menu */}
      <div ref={dialogRef} role="dialog" aria-modal="true" tabIndex={-1} aria-label={t('navigation')} className="fixed left-0 top-0 h-full w-80 max-w-[85vw] overflow-y-auto overscroll-contain bg-white shadow-xl outline-none">
        <div className="p-4 border-b border-neutral-200">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-neutral-900">{t('navigation')}</h2>
            <button
              onClick={onClose}
              aria-label={t('close')}
              className="p-2 rounded-md text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100"
            >
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        <div className="p-4">
          {/* Home */}
          <button
            onClick={handleHomeClick}
            className="flex items-center w-full p-3 rounded-lg text-left hover:bg-neutral-100 transition-colors"
          >
            <Home className="h-5 w-5 mr-3 text-primary-800" />
            <span className="font-medium">{t('allExhibitions')}</span>
          </button>

          {/* Exhibitions */}
          <div className="mt-6">
            <h3 className="text-sm font-semibold text-neutral-700 mb-3 px-3">{t('exhibitions')}</h3>
            <div className="space-y-1">
              {exhibitions.map((exhibition) => (
                <button
                  key={exhibition.id}
                  onClick={() => handleExhibitionClick(exhibition.id)}
                  className="flex items-start w-full p-3 rounded-lg text-left hover:bg-neutral-100 transition-colors"
                >
                  <BookOpen className="h-5 w-5 mr-3 text-neutral-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <div lang={fieldLanguage(exhibition, 'title', currentLanguage)} className="font-medium text-neutral-900 text-sm line-clamp-2">
                      {exhibition.title}
                    </div>
                    {exhibition.location && (
                      <div lang={fieldLanguage(exhibition, 'location', currentLanguage)} className="text-xs text-neutral-600 mt-1">
                        {exhibition.location}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};