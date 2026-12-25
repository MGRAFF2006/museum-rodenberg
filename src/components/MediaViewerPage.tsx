import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import { usePageTitle } from '../hooks/usePageTitle';
import type { RequiredMedia } from '../types';
import { availableMediaTab, openGallery, mediaSelection } from '../utils/mediaGallery';
import { MediaGallery } from './MediaGallery';

interface MediaViewerPageProps extends RequiredMedia {
  onBack: () => void;
  initialTab?: string | null;
  initialUrl?: string | null;
}

/** The gallery as a page of its own, for phones and links. */
export const MediaViewerPage: React.FC<MediaViewerPageProps> = ({ images, videos, audio, onBack, initialTab, initialUrl }) => {
  const { t } = useLanguage();
  usePageTitle(t('media'));
  const { media, openedUrl } = openGallery({ images, videos, audio }, mediaSelection(initialTab ?? 'images', initialUrl));

  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <button onClick={onBack} className="flex items-center text-primary-800 hover:text-primary-600 transition-colors">
            <ArrowLeft className="h-5 w-5 mr-2" />
            {t('back')}
          </button>
        </div>
      </div>

      <div className="on-dark bg-gradient-to-r from-primary-800 to-primary-600 text-white">
        <div className="max-w-4xl mx-auto px-4 py-6">
          <h1 className="text-2xl md:text-3xl font-bold">{t('media')}</h1>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6">
        <MediaGallery media={media} initialTab={availableMediaTab(initialTab, media)} openedUrl={openedUrl} />
      </div>
    </div>
  );
};
