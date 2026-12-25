import React from 'react';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { BilingualText } from './BilingualText';
import { TranslationWarning } from './TranslationWarning';
import { TextToSpeechButton } from './TextToSpeechButton';
import { useLanguage, type Language } from '../hooks/useLanguage';
import { usePageTitle } from '../hooks/usePageTitle';
import { stripMarkdown } from '../utils/markdownUtils';

interface DetailedContentPageProps {
  title: string;
  content: string;
  /** Language the content is written in; may differ from the interface. */
  language: Language;
  german?: string;
  titleLanguage: Language;
  onBack: () => void;
  onMediaClick?: (type: 'image' | 'video' | 'audio', url: string, title?: string) => void;
}

export const DetailedContentPage: React.FC<DetailedContentPageProps> = ({
  title,
  content,
  language,
  german,
  titleLanguage,
  onBack,
  onMediaClick,
}) => {
  const { currentLanguage, t } = useLanguage();
  usePageTitle(title);
  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Header */}
      <div className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <button
              onClick={onBack}
              className="flex items-center text-primary-800 hover:text-primary-600 transition-colors"
            >
              <ArrowLeft className="h-5 w-5 mr-2" />
              {t('back')}
            </button>
            <TextToSpeechButton
              text={stripMarkdown(content)}
              language={language}
            />
          </div>
        </div>
      </div>

      {/* Title Banner */}
      <div className="on-dark bg-gradient-to-r from-primary-800 to-primary-600 text-white">
        <div className="max-w-4xl mx-auto px-4 py-8">
          <div className="flex items-center">
            <BookOpen className="h-8 w-8 mr-4" />
            <h1 lang={titleLanguage} className="text-2xl md:text-3xl font-bold">{title}</h1>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-8">
        <TranslationWarning isMissing={language !== currentLanguage || titleLanguage !== currentLanguage} />
        <div className="bg-white rounded-lg shadow-lg p-4 md:p-6">
          <BilingualText content={content} language={language} german={german} onMediaClick={onMediaClick} />
        </div>
        
        {/* Bottom spacing for mobile */}
        <div className="h-8 md:h-0"></div>
      </div>
    </div>
  );
};