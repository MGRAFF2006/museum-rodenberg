import React from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import { useDialog } from '../hooks/useDialog';
import type { RequiredMedia } from '../types';
import { mediaTab, openGallery, withSelectedMedia, type MediaSelection } from '../utils/mediaGallery';
import { MediaGallery } from './MediaGallery';

interface MediaViewerProps extends RequiredMedia {
  onClose: () => void;
  initialItem?: MediaSelection;
}

/** The gallery on top of the current page. */
export const MediaViewer: React.FC<MediaViewerProps> = ({ images, videos, audio, onClose, initialItem }) => {
  const { t } = useLanguage();
  const media = withSelectedMedia({ images, videos, audio }, initialItem);
  const dialogRef = useDialog<HTMLDivElement>(true, onClose);

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-75 flex items-center justify-center p-4">
      <div ref={dialogRef} role="dialog" aria-modal="true" tabIndex={-1} aria-label={t('media')} className="outline-none bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-neutral-900">{t('media')}</h2>
          <button
            onClick={onClose}
            aria-label={t('close')}
            className="p-2 rounded-md text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100"
          >
            <X className="h-6 w-6" />
          </button>
        </div>
        <MediaGallery
          media={media}
          initialTab={initialItem && mediaTab(initialItem.type)}
          openedUrl={openGallery(media, initialItem).openedUrl}
        />
      </div>
    </div>
  );
};
