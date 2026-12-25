import React from 'react';
import { X, BookOpen, Play } from 'lucide-react';
import { BilingualText } from './BilingualText';
import { TextToSpeechButton } from './TextToSpeechButton';
import { useLanguage, type Language } from '../hooks/useLanguage';
import { useDialog } from '../hooks/useDialog';
import { useMediaViewer } from '../hooks/useMediaViewer';
import type { Media } from '../types';
import { stripMarkdown } from '../utils/markdownUtils';
import { getMediaGallery, hasMedia } from '../utils/mediaGallery';

interface DetailedContentModalProps {
  onClose: () => void;
  title: string;
  content: string;
  /** Language the content is written in; may differ from the interface. */
  language: Language;
  german?: string;
  titleLanguage?: Language;
  media?: Media;
}

/** The long text on top of the current page. */
export const DetailedContentModal: React.FC<DetailedContentModalProps> = ({
  onClose, title, content, language, german, titleLanguage, media,
}) => {
  const { t } = useLanguage();
  const gallery = getMediaGallery(media, content);
  const { open, viewer } = useMediaViewer(gallery);
  const dialogRef = useDialog<HTMLDivElement>(true, onClose);

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-75 flex items-center justify-center p-4">
      <div ref={dialogRef} role="dialog" aria-modal="true" tabIndex={-1} aria-label={title} className="outline-none bg-white rounded-xl shadow-2xl w-full max-w-4xl h-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-6 border-b border-neutral-200 bg-gradient-to-r from-primary-50 to-primary-100 flex-shrink-0 flex items-center justify-between gap-4">
          <div className="flex items-center min-w-0">
            <BookOpen className="h-6 w-6 text-primary-800 mr-3 shrink-0" />
            <h2 lang={titleLanguage} className="text-2xl font-bold text-neutral-900 truncate">{title}</h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <TextToSpeechButton text={stripMarkdown(content)} language={language} />
            {hasMedia(gallery) && (
              <button
                onClick={() => open()}
                className="flex items-center px-3 py-2 bg-primary-800 text-on-primary rounded-lg hover:bg-primary-700 transition-colors text-sm"
              >
                <Play className="h-4 w-4 mr-2" />
                {t('media')}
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

        <div className="flex-1 overflow-y-auto p-6">
          <BilingualText content={content} language={language} german={german} onMediaClick={(type, url) => open({ type, url })} />
        </div>
      </div>
      {viewer}
    </div>
  );
};
