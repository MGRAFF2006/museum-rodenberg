import React from 'react';
import { Bookmark, Search, Home, Menu, QrCode } from 'lucide-react';
import { LanguageSelector } from './LanguageSelector';
import { useLanguage } from '../hooks/useLanguage';
import { useShortlist } from '../utils/shortlist';

interface HeaderProps {
  onSearchChange: (query: string) => void;
  onHomeClick: () => void;
  onMenuToggle: () => void;
  onQRScanToggle: () => void;
  onShortlistClick: () => void;
  searchQuery: string;
}

export const Header: React.FC<HeaderProps> = ({ 
  onSearchChange, 
  onHomeClick, 
  onMenuToggle, 
  onQRScanToggle,
  onShortlistClick,
  searchQuery
}) => {
  const { currentLanguage, t, changeLanguage } = useLanguage();
  const shortlist = useShortlist();
  return (
    <header className="print:hidden bg-white border-b border-neutral-200 sticky top-0 z-50 shadow-sm">
      <div className="container-max max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20">
          {/* Logo and Title */}
          <div className="flex items-center gap-3 md:gap-4">
            <button
              onClick={onMenuToggle}
              className="p-2 rounded-md text-neutral-600 hover:text-primary-700 hover:bg-neutral-100 transition-colors md:hidden focus-ring-sm"
              aria-label={t('menu')}
            >
              <Menu className="h-6 w-6" />
            </button>
            <button
              onClick={onHomeClick}
              className="flex items-center gap-3 text-primary-700 hover:text-primary-600 transition-colors focus-ring-sm"
              aria-label={t('backToHome')}
            >
              <Home className="h-8 w-8" />
              <div className="hidden sm:block">
                <p className="text-heading font-serif font-bold text-neutral-900">Museum Rodenberg</p>
                <p className="text-caption text-neutral-500">{t('museumHeaderSubtitle')}</p>
              </div>
            </button>
          </div>

          {/* Search Bar */}
          <div className="flex-1 max-w-md mx-4 hidden md:block">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-neutral-400 h-5 w-5 pointer-events-none" />
              <input
                type="text"
                placeholder={t('searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                className="input-base pl-10"
                aria-label={t('search')}
              />
            </div>
          </div>

          {/* Navigation Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={onQRScanToggle}
              className="p-2 rounded-md text-neutral-600 hover:text-primary-700 hover:bg-neutral-100 transition-colors focus-ring-sm"
              title={t('qrScanner')}
              aria-label={t('qrScanner')}
            >
              <QrCode className="h-6 w-6" />
            </button>

            {shortlist.length > 0 && (
              <button
                onClick={onShortlistClick}
                className="p-2 rounded-md flex items-center text-neutral-600 hover:text-primary-700 hover:bg-neutral-100 transition-colors focus-ring-sm"
                title={t('shortlist')}
                aria-label={`${t('shortlist')} (${shortlist.length})`}
              >
                <Bookmark className="h-6 w-6" />
                <span className="text-body-sm font-medium">{shortlist.length}</span>
              </button>
            )}
            
            <LanguageSelector
              currentLanguage={currentLanguage}
              onLanguageChange={changeLanguage}
            />
            
            <button
              onClick={onHomeClick}
              className="px-4 py-2 text-body-sm font-semibold text-primary-700 hover:text-primary-600 transition-colors hidden md:block focus-ring-sm"
            >
              {t('allExhibitions')}
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="py-3 md:hidden border-t border-neutral-200">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-neutral-400 h-5 w-5 pointer-events-none" />
            <input
              type="text"
              placeholder={t('searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="input-base pl-10 w-full"
              aria-label={t('search')}
            />
          </div>
        </div>
      </div>
    </header>
  );
};