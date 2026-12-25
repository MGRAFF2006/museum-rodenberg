import React, { useState } from 'react';
import { X, BookOpen, Play } from 'lucide-react';
import { MarkdownRenderer } from './MarkdownRenderer';
import { MediaViewer } from './MediaViewer';
import { TextToSpeechButton } from './TextToSpeechButton';
import { useLanguage, type Language } from '../hooks/useLanguage';
import { useDialog } from '../hooks/useDialog';
import { stripMarkdown } from '../utils/markdownUtils';
import { getMediaGallery } from '../utils/mediaGallery';

interface DetailedContentModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  content: string;
  /** Language the content is written in; may differ from the interface. */
  language: Language;
  titleLanguage?: Language;
  media?: {
    images: string[];
    videos: Array<{ url: string; title: string; description: string }>;
    audio: Array<{ url: string; title: string; description: string }>;
  };
}

export const DetailedContentModal: React.FC<DetailedContentModalProps> = ({
  isOpen,
  onClose,
  title,
  content,
  language,
  titleLanguage,
  media,
}) => {
  const { t } = useLanguage();
  const [isMediaViewerOpen, setIsMediaViewerOpen] = useState(false);
  const [mediaViewerInitialItem, setMediaViewerInitialItem] = useState<{type: 'image' | 'video' | 'audio', url: string} | undefined>();

  const dialogRef = useDialog<HTMLDivElement>(isOpen, onClose);
  if (!isOpen) return null;

  const handleMediaClick = (type: 'image' | 'video' | 'audio', url: string) => {
    setMediaViewerInitialItem({ type, url });
    setIsMediaViewerOpen(true);
  };

  const gallery = getMediaGallery(media, content);
  const hasMedia = gallery.images.length > 0 || gallery.videos.length > 0 || gallery.audio.length > 0;

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-75 flex items-center justify-center p-0 md:p-4">
      <div ref={dialogRef} role="dialog" aria-modal="true" tabIndex={-1} aria-label={title} className="outline-none bg-white md:rounded-xl shadow-2xl w-full h-full md:max-w-4xl md:w-full md:max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 md:p-6 border-b border-neutral-200 bg-gradient-to-r from-primary-50 to-primary-100 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <BookOpen className="h-6 w-6 text-primary-800 mr-3" />
              <h2 lang={titleLanguage} className="text-lg md:text-2xl font-bold text-neutral-900 truncate">{title}</h2>
            </div>
            <div className="flex items-center space-x-2">
              <TextToSpeechButton
                text={stripMarkdown(content)}
                language={language}
              />
              {hasMedia && (
                <button
                  onClick={() => setIsMediaViewerOpen(true)}
                  className="hidden md:flex items-center px-3 py-2 bg-primary-800 text-white rounded-lg hover:bg-primary-700 transition-colors text-sm"
                >
                  <Play className="h-4 w-4 mr-2" />
                  {t('media')}
                </button>
              )}
              {hasMedia && (
                <button
                  onClick={() => setIsMediaViewerOpen(true)}
                  className="md:hidden p-2 bg-primary-800 text-white rounded-lg hover:bg-primary-700 transition-colors"
                  title={t('media')}
                >
                  <Play className="h-5 w-5" />
                </button>
              )}
              <button
                onClick={onClose}
                aria-label={t('close')}
                className="p-2 rounded-md text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-4 md:p-6" lang={language}>
            <MarkdownRenderer 
              content={content} 
              onMediaClick={handleMediaClick}
            />
          </div>
        </div>
      </div>

      {/* Media Viewer */}
      {(hasMedia || mediaViewerInitialItem) && (
        <MediaViewer
          images={gallery.images}
          videos={gallery.videos}
          audio={gallery.audio}
          isOpen={isMediaViewerOpen}
          onClose={() => {
            setIsMediaViewerOpen(false);
            setMediaViewerInitialItem(undefined);
          }}
          initialItem={mediaViewerInitialItem}
        />
      )}
    </div>
  );
};
