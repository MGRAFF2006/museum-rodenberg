import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, Music, Play, type LucideIcon } from 'lucide-react';
import { useImageLabel } from '../hooks/useImageLabel';
import { useIsMobile } from '../hooks/useIsMobile';
import { useLanguage } from '../hooks/useLanguage';
import { useMediaViewer } from '../hooks/useMediaViewer';
import { usePageTitle } from '../hooks/usePageTitle';
import type { Artifact, Exhibition, RequiredMedia } from '../types';
import { stripMarkdown } from '../utils/markdownUtils';
import { getMediaGallery, hasMedia, mediaViewerSearch, type MediaSelection } from '../utils/mediaGallery';
import { fieldLanguage } from '../utils/translationUtils';
import { BilingualText } from './BilingualText';
import { DetailedContentModal } from './DetailedContentModal';
import { ShareButton } from './ShareButton';
import { TextToSpeechButton } from './TextToSpeechButton';
import { ThemeLink } from './ThemeLink';
import { TranslationWarning } from './TranslationWarning';

interface Field { name: string; label: string; icon: LucideIcon }

interface ItemPageProps {
  item: Exhibition | Artifact;
  /** Address of this page. */
  path: string;
  backTo: string;
  backLabel: React.ReactNode;
  /** Beside the share button. */
  actions?: React.ReactNode;
  /** Shown below the title. */
  subtitle?: React.ReactNode;
  descriptionTitle: string;
  factsTitle: string;
  /** Short facts in the sidebar, in this order. Empty ones are left out. */
  facts: Field[];
  /** Further sections below the media. */
  children?: React.ReactNode;
}

const TextSection: React.FC<{ title: string; text: string; language: ReturnType<typeof fieldLanguage>; german?: string; onMediaClick: (type: MediaSelection['type'], url: string) => void }> = ({
  title, text, language, german, onMediaClick,
}) => (
  <>
    <div className="flex items-start justify-between gap-4 mb-4 pb-4 border-b border-neutral-200">
      <h2 className="text-heading-lg font-serif font-bold text-neutral-900">{title}</h2>
      <TextToSpeechButton text={stripMarkdown(text)} language={language} size="md" />
    </div>
    <BilingualText content={text} language={language} german={german} onMediaClick={onMediaClick} />
  </>
);

/** What the pages of exhibitions and artifacts have in common. */
export const ItemPage: React.FC<ItemPageProps> = ({
  item, path, backTo, backLabel, actions, subtitle, descriptionTitle, factsTitle, facts, children,
}) => {
  const { currentLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [isLongTextOpen, setIsLongTextOpen] = useState(false);
  usePageTitle(item.title);

  const languageOf = (field: string) => fieldLanguage(item, field, currentLanguage);
  const longText = item.detailedContent?.[currentLanguage] || item.detailedContent?.de;
  const significance = item.significance as string | undefined;
  const gallery = getMediaGallery(item.media, item.description, significance, longText);
  const { open, viewer } = useMediaViewer(gallery);
  // On a phone the gallery is a page, so that the back button closes it.
  const openMedia = (selection?: MediaSelection) =>
    isMobile ? navigate(`${path}/media${mediaViewerSearch(selection)}`) : open(selection);
  const onMediaClick = (type: MediaSelection['type'], url: string) => openMedia({ type, url });

  const shownFacts = facts.map(fact => ({ ...fact, text: [item[fact.name] ?? []].flat().join(', ') })).filter(({ text }) => text);

  return (
    <div className="bg-neutral-50 min-h-screen">
      <div className="bg-white border-b border-neutral-200 sticky top-0 z-10">
        <div className="container-max max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-x-4">
          <Link to={backTo} className="flex items-center py-4 text-primary-600 hover:text-primary-700 transition-colors focus-ring-sm">
            <ArrowLeft className="h-5 w-5 mr-2" />
            <span className="text-body font-medium">{backLabel}</span>
          </Link>
          <div className="flex items-center gap-4">
            {actions}
            <ShareButton path={path} title={item.title} />
          </div>
        </div>
      </div>

      {item.isDraft && <p role="note" className="bg-accent-100 text-accent-700 text-center p-3 font-semibold">{t('draftNotice')}</p>}
      <div className="relative min-h-[16rem] md:min-h-[24rem] overflow-hidden bg-neutral-200">
        <img src={item.image} alt={item.title} lang={languageOf('title')} className="w-full h-full object-cover absolute inset-0" />
        <div className="on-dark absolute inset-0 bg-black/50 flex items-end">
          <div className="container-max max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-6 md:pb-8 pt-16 md:pt-24 w-full">
            <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4">
              <div className="flex-1">
                <h1 lang={languageOf('title')} className="text-heading-xl md:text-display font-serif font-bold text-white mb-2 md:mb-3">
                  {item.title}
                </h1>
                {subtitle}
              </div>
              {item.description && (
                <TextToSpeechButton
                  text={stripMarkdown(item.description)}
                  language={languageOf('description')}
                  size="lg"
                  className="bg-white/20 backdrop-blur text-white hover:bg-white/30"
                />
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="container-max max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="pt-8 md:pt-10">
          <TranslationWarning isMissing={!!item.isTranslationMissing} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pb-8 md:pb-10">
          <div className="lg:col-span-2 space-y-6">
            {(item.description || longText) && (
              <section className="card-lg p-5 md:p-6 space-y-4">
                {item.description && (
                  <div>
                    <TextSection
                      title={descriptionTitle} text={item.description} language={languageOf('description')}
                      german={item.german?.description} onMediaClick={onMediaClick}
                    />
                  </div>
                )}
                {longText && (
                  <button onClick={() => (isMobile ? navigate(`${path}/details`) : setIsLongTextOpen(true))} className="btn btn-primary">
                    <BookOpen className="h-4 w-4 mr-2" />
                    {t('readMore')}
                  </button>
                )}
              </section>
            )}

            {significance && (
              <section className="card-lg p-5 md:p-6">
                <TextSection
                  title={t('historicalSignificance')} text={significance} language={languageOf('significance')}
                  german={item.german?.significance} onMediaClick={onMediaClick}
                />
              </section>
            )}

            {hasMedia(gallery) && <MediaPreview gallery={gallery} onOpen={openMedia} />}
            {children}
          </div>

          {(shownFacts.length > 0 || !!item.tags?.length) && (
            <div className="lg:col-span-1">
              <div className="card-lg p-5 md:p-6 sticky top-24">
                <h3 className="text-heading font-serif font-bold text-neutral-900 mb-4 pb-4 border-b border-neutral-200">{factsTitle}</h3>
                <div className="space-y-4 break-words">
                  {shownFacts.map(({ name, label, icon: Icon, text }) => (
                    <div key={name}>
                      <div className="metadata mb-3">
                        <Icon className="metadata-icon" />
                        <p className="text-caption font-semibold text-neutral-900">{label}</p>
                      </div>
                      <p lang={languageOf(name)} className="text-body-sm text-neutral-600 ml-6 break-words">{text}</p>
                    </div>
                  ))}
                  {!!item.tags?.length && (
                    <div className={shownFacts.length > 0 ? 'pt-6 border-t border-neutral-200' : ''}>
                      <h4 className="text-caption font-semibold text-neutral-900 mb-3">{t('themes')}</h4>
                      <div className="flex flex-wrap gap-2">
                        {item.tags.map(tag => <ThemeLink key={tag} theme={tag} />)}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {!isMobile && viewer}
      {!isMobile && isLongTextOpen && longText && (
        <DetailedContentModal
          onClose={() => setIsLongTextOpen(false)}
          title={item.title}
          titleLanguage={languageOf('title')}
          content={longText}
          language={languageOf('detailedContent')}
          german={item.detailedContent?.de}
          media={item.media}
        />
      )}
    </div>
  );
};

/** The first items of a gallery. */
function MediaPreview({ gallery, onOpen }: { gallery: RequiredMedia; onOpen: (selection?: MediaSelection) => void }) {
  const { t } = useLanguage();
  const imageLabel = useImageLabel();
  const tile = 'aspect-square rounded-md overflow-hidden focus-ring-sm group relative flex items-center justify-center border border-neutral-200';
  const caption = 'text-[10px] absolute bottom-1 left-1 right-1 truncate text-center px-1 rounded';

  return (
    <section className="card-lg p-5 md:p-6">
      <div className="flex items-center justify-between mb-4 pb-4 border-b border-neutral-200">
        <h2 className="text-heading-lg font-serif font-bold text-neutral-900">{t('media')}</h2>
        <button onClick={() => onOpen()} className="btn btn-accent btn-sm">
          <Play className="h-4 w-4 mr-2" />
          {t('viewMedia')}
        </button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {gallery.images.slice(0, 8).map((url, index) => (
          <button key={`image-${index}`} type="button" className={`${tile} bg-neutral-100`} aria-label={imageLabel(url, index)} onClick={() => onOpen({ type: 'image', url })}>
            <img src={url} alt="" loading="lazy" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300" />
          </button>
        ))}
        {gallery.videos.slice(0, 4).map(({ url, title }, index) => (
          <button key={`video-${index}`} type="button" className={`${tile} bg-black`} aria-label={title || t('video')} onClick={() => onOpen({ type: 'video', url })}>
            <video src={url} className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:opacity-60 transition-opacity" />
            <Play className="h-10 w-10 text-white z-10" />
            <span className={`${caption} text-white bg-black/50 z-10`}>{title || t('video')}</span>
          </button>
        ))}
        {gallery.audio.slice(0, 4).map(({ url, title }, index) => (
          <button key={`audio-${index}`} type="button" className={`${tile} bg-primary-50`} aria-label={title || t('audio')} onClick={() => onOpen({ type: 'audio', url })}>
            <Music className="h-10 w-10 text-primary-600" />
            <span className={`${caption} text-primary-700`}>{title || t('audio')}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
